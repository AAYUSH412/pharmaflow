import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import { getNextNumber, peekNextNumber, getFinancialYear } from '../utils/number-generator';
import { uploadFile, generateSecureUrl, deleteFile, CONTAINERS } from '../services/storage';
import logger from '../utils/logger';
import {
  isIntraStateSupply,
  calculateInvoiceGST,
  calculateItemGST,
  parseGstRate,
  getStateCode,
  GSTValidationError,
} from '../utils/gst-calculator';
import { generateQuotationPDF } from '../services/pdf/quotation-pdf';
import type { GSTRateBreakdown } from '../services/pdf/types';
import { createAuditLog } from '../utils/audit';
import { parsePagination } from '../utils/pagination';
import { getCompanySettingsCached } from '../utils/cache';

const VALID_TRANSITIONS: Record<string, string[]> = {
  DRAFT:    ['SENT'],
  SENT:     ['VIEWED', 'EXPIRED'],
  VIEWED:   ['ACCEPTED', 'REJECTED', 'EXPIRED'],
  ACCEPTED: [],
  REJECTED: [],
  EXPIRED:  [],
};

// ============================================
// GET /api/quotations
// ============================================
export const getQuotations = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { status = '', customerId = '', search = '' } = req.query;
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.QuotationWhereInput = {};

    if (status) {
      where.status = status as Prisma.QuotationWhereInput['status'];
    }
    if (customerId) {
      where.customerId = customerId as string;
    }
    if (search) {
      where.OR = [
        { quotationNumber: { contains: search as string, mode: 'insensitive' } },
        { customer: { name: { contains: search as string, mode: 'insensitive' } } },
      ];
    }

    const [quotations, total] = await Promise.all([
      prisma.quotation.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: { id: true, name: true, email: true, phone: true, city: true },
          },
          inquiry: {
            select: { id: true, inquiryNumber: true, subject: true },
          },
          _count: { select: { items: true } },
        },
      }),
      prisma.quotation.count({ where }),
    ]);

    res.json({
      success: true,
      data: quotations,
      meta: {
        page,
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// POST /api/quotations
// ============================================
export const createQuotation = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { customerId, inquiryId, validUntil, discount, shippingCost, notes, placeOfSupply, items } = req.body;

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, state: true, isActive: true },
    });
    if (!customer || !customer.isActive) {
      res.status(404).json({ success: false, error: 'Customer not found or inactive' });
      return;
    }

    if (inquiryId) {
      const inquiry = await prisma.inquiry.findUnique({ where: { id: inquiryId } });
      if (!inquiry) {
        res.status(404).json({ success: false, error: 'Inquiry not found' });
        return;
      }
    }

    const companySettings = await getCompanySettingsCached();
    const companyStateCode = companySettings?.stateCode || '24';
    const customerStateCode = getStateCode(customer.state || '');
    const intraState = placeOfSupply
      ? placeOfSupply === companyStateCode
      : isIntraStateSupply(customerStateCode, companyStateCode);

    const processedItems = (items as Array<{
      productId?: string;
      productName: string;
      quantity: number;
      unit: string;
      spec?: string;
      unitPrice: number;
      gstRate: number;
      hsnCode?: string;
      make?: string;
      notes?: string;
    }>).map(item => {
      const taxableValue = item.quantity * item.unitPrice;
      const gstCalc = calculateItemGST(taxableValue, parseGstRate(item.gstRate), intraState);
      return {
        ...item,
        taxableValue,
        amount: taxableValue,
        gstCalc,
      };
    });

    const discountAmt = discount ?? 0;
    const shippingAmt = shippingCost ?? 0;

    // Apply discount proportionally across items for GST base
    const rawSubtotal = processedItems.reduce((s, i) => s + i.taxableValue, 0);
    const discountedItems = rawSubtotal > 0
      ? processedItems.map(i => ({
          taxableValue: i.taxableValue * (1 - discountAmt / rawSubtotal),
          gstRate: i.gstCalc.gstRate,
        }))
      : processedItems.map(i => ({ taxableValue: i.taxableValue, gstRate: i.gstCalc.gstRate }));

    const gstTotals = calculateInvoiceGST(discountedItems, intraState);
    const totalValue = rawSubtotal - discountAmt + gstTotals.totalGstAmount + shippingAmt;

    // Compute per-rate GST breakdowns
    const rateMap = new Map<number, { taxableValue: number; cgst: number; sgst: number; igst: number }>();
    for (let i = 0; i < processedItems.length; i++) {
      const item = processedItems[i]!;
      const discItem = discountedItems[i]!;
      const rate = parseGstRate(item.gstCalc.gstRate);
      const calc = calculateItemGST(discItem.taxableValue, rate, intraState);
      const entry = rateMap.get(rate) ?? { taxableValue: 0, cgst: 0, sgst: 0, igst: 0 };
      entry.taxableValue += discItem.taxableValue;
      entry.cgst += calc.cgstAmount;
      entry.sgst += calc.sgstAmount;
      entry.igst += calc.igstAmount;
      rateMap.set(rate, entry);
    }

    const quotationNumber = await getNextNumber('QT', new Date());
    const financialYear = getFinancialYear(new Date());
    const resolvedPlaceOfSupply = placeOfSupply || companyStateCode;

    const quotation = await prisma.quotation.create({
      data: {
        quotationNumber,
        customerId,
        inquiryId: inquiryId || undefined,
        validUntil: new Date(validUntil),
        subtotal: rawSubtotal,
        discount: discountAmt || undefined,
        shippingCost: shippingAmt || undefined,
        cgstAmount: gstTotals.cgstAmount,
        sgstAmount: gstTotals.sgstAmount,
        igstAmount: gstTotals.igstAmount,
        gstAmount: gstTotals.totalGstAmount,
        isIntraState: intraState,
        placeOfSupply: resolvedPlaceOfSupply,
        totalValue,
        financialYear,
        notes: notes || undefined,
        items: {
          create: processedItems.map((item, i) => {
            const discItem = discountedItems[i]!;
            const discGst = calculateItemGST(discItem.taxableValue, item.gstCalc.gstRate, intraState);
            return {
              productId: item.productId ?? null,
              productName: item.productName,
              quantity: item.quantity,
              unit: item.unit,
              spec: item.spec || undefined,
              unitPrice: item.unitPrice,
              gstRate: item.gstCalc.gstRate,
              amount: item.amount,
              taxableValue: item.taxableValue,
              hsnCode: item.hsnCode || undefined,
              make: item.make || undefined,
              notes: item.notes || undefined,
              cgstAmount: discGst.cgstAmount,
              sgstAmount: discGst.sgstAmount,
              igstAmount: discGst.igstAmount,
            };
          }),
        },
      },
      include: {
        items: true,
        customer: true,
        inquiry: { select: { id: true, inquiryNumber: true } },
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Quotation',
      entityId: quotation.id,
      changes: { quotationNumber, customerId, totalValue, itemCount: processedItems.length },
      req,
    });

    res.status(201).json({
      success: true,
      data: quotation,
      message: 'Quotation created successfully',
    });
  } catch (error) {
    if (error instanceof GSTValidationError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
};

// ============================================
// GET /api/quotations/:id
// ============================================
export const getQuotation = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid quotation id' });
      return;
    }

    const quotation = await prisma.quotation.findUnique({
      where: { id },
      include: {
        customer: true,
        inquiry: { select: { id: true, inquiryNumber: true, subject: true } },
        items: { orderBy: { createdAt: 'asc' } },
        invoice: { select: { id: true, invoiceNumber: true, status: true } },
      },
    });

    if (!quotation) {
      res.status(404).json({ success: false, error: 'Quotation not found' });
      return;
    }

    res.json({ success: true, data: quotation });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/quotations/:id
// ============================================
export const updateQuotation = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid quotation id' });
      return;
    }

    const existing = await prisma.quotation.findUnique({
      where: { id },
      include: { items: true, customer: true },
    });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Quotation not found' });
      return;
    }

    if (existing.status !== 'DRAFT') {
      res.status(400).json({
        success: false,
        error: `Only DRAFT quotations can be edited. Current status: ${existing.status}`,
      });
      return;
    }

    const { validUntil, discount, shippingCost, notes, placeOfSupply, items } = req.body;

    const updateData: Prisma.QuotationUpdateInput = {};

    if (validUntil !== undefined) updateData.validUntil = new Date(validUntil);
    if (notes !== undefined) updateData.notes = notes;
    if (placeOfSupply !== undefined) updateData.placeOfSupply = placeOfSupply;

    // Recalculate GST if items or financial fields are provided
    if (items !== undefined) {
      const companySettings = await getCompanySettingsCached();
      const companyStateCode = companySettings?.stateCode || '24';
      const customerStateCode = getStateCode(existing.customer.state || '');
      const resolvedPlaceOfSupply = placeOfSupply || existing.placeOfSupply || companyStateCode;
      const intraState = resolvedPlaceOfSupply === companyStateCode
        ? true
        : isIntraStateSupply(customerStateCode, companyStateCode);

      const processedItems = (items as Array<{
        productId?: string;
        productName: string;
        quantity: number;
        unit: string;
        spec?: string;
        unitPrice: number;
        gstRate: number;
        hsnCode?: string;
        make?: string;
        notes?: string;
      }>).map(item => {
        const taxableValue = item.quantity * item.unitPrice;
        const gstCalc = calculateItemGST(taxableValue, parseGstRate(item.gstRate), intraState);
        return { ...item, taxableValue, amount: taxableValue, gstCalc };
      });

      const discountAmt = discount ?? existing.discount ?? 0;
      const shippingAmt = shippingCost ?? existing.shippingCost ?? 0;
      const rawSubtotal = processedItems.reduce((s, i) => s + i.taxableValue, 0);

      const discountedItems = rawSubtotal > 0
        ? processedItems.map(i => ({
            taxableValue: i.taxableValue * (1 - discountAmt / rawSubtotal),
            gstRate: i.gstCalc.gstRate,
          }))
        : processedItems.map(i => ({ taxableValue: i.taxableValue, gstRate: i.gstCalc.gstRate }));

      const gstTotals = calculateInvoiceGST(discountedItems, intraState);
      const totalValue = rawSubtotal - discountAmt + gstTotals.totalGstAmount + shippingAmt;

      updateData.subtotal = rawSubtotal;
      updateData.discount = discountAmt || undefined;
      updateData.shippingCost = shippingAmt || undefined;
      updateData.cgstAmount = gstTotals.cgstAmount;
      updateData.sgstAmount = gstTotals.sgstAmount;
      updateData.igstAmount = gstTotals.igstAmount;
      updateData.gstAmount = gstTotals.totalGstAmount;
      updateData.isIntraState = intraState;
      updateData.totalValue = totalValue;

      // Replace items — delete old, insert new
      updateData.items = {
        deleteMany: {},
        create: processedItems.map((item, i) => {
          const discItem = discountedItems[i]!;
          const discGst = calculateItemGST(discItem.taxableValue, item.gstCalc.gstRate, intraState);
          return {
            productId: item.productId ?? null,
            productName: item.productName,
            quantity: item.quantity,
            unit: item.unit,
            spec: item.spec || undefined,
            unitPrice: item.unitPrice,
            gstRate: item.gstCalc.gstRate,
            amount: item.amount,
            taxableValue: item.taxableValue,
            hsnCode: item.hsnCode || undefined,
            make: item.make || undefined,
            notes: item.notes || undefined,
            cgstAmount: discGst.cgstAmount,
            sgstAmount: discGst.sgstAmount,
            igstAmount: discGst.igstAmount,
          };
        }),
      };
    } else if (discount !== undefined || shippingCost !== undefined) {
      // No items provided — just update discount/shipping and recalculate totals
      const discountAmt = discount ?? existing.discount ?? 0;
      const shippingAmt = shippingCost ?? existing.shippingCost ?? 0;
      const rawSubtotal = existing.subtotal;
      const intraState = existing.isIntraState;

      const discountedItems = existing.items.map(i => ({
        taxableValue: i.taxableValue ?? i.unitPrice * i.quantity,
        gstRate: i.gstRate,
      }));
      const adjustedItems = rawSubtotal > 0
        ? discountedItems.map(i => ({
            taxableValue: i.taxableValue * (1 - discountAmt / rawSubtotal),
            gstRate: i.gstRate,
          }))
        : discountedItems;

      const gstTotals = calculateInvoiceGST(adjustedItems, intraState);
      const totalValue = rawSubtotal - discountAmt + gstTotals.totalGstAmount + shippingAmt;

      updateData.discount = discountAmt || undefined;
      updateData.shippingCost = shippingAmt || undefined;
      updateData.cgstAmount = gstTotals.cgstAmount;
      updateData.sgstAmount = gstTotals.sgstAmount;
      updateData.igstAmount = gstTotals.igstAmount;
      updateData.gstAmount = gstTotals.totalGstAmount;
      updateData.totalValue = totalValue;
    }

    const quotation = await prisma.quotation.update({
      where: { id },
      data: updateData,
      include: { items: true, customer: { select: { id: true, name: true } } },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Quotation',
      entityId: id,
      changes: { quotationNumber: existing.quotationNumber, itemsReplaced: items !== undefined },
      req,
    });

    res.json({ success: true, data: quotation, message: 'Quotation updated successfully' });
  } catch (error) {
    if (error instanceof GSTValidationError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
};

// ============================================
// DELETE /api/quotations/:id
// ============================================
export const deleteQuotation = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid quotation id' });
      return;
    }

    const existing = await prisma.quotation.findUnique({ where: { id }, select: { id: true, status: true, quotationNumber: true, pdfUrl: true } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Quotation not found' });
      return;
    }

    if (existing.status !== 'DRAFT') {
      res.status(400).json({
        success: false,
        error: `Only DRAFT quotations can be deleted. Current status: ${existing.status}`,
      });
      return;
    }

    if (existing.pdfUrl) {
      try {
        await deleteFile(CONTAINERS.GENERATED, existing.pdfUrl);
      } catch (err) {
        logger.warn({ err, quotationId: id, blobName: existing.pdfUrl }, 'Failed to delete quotation PDF from Azure; continuing with DB deletion');
      }
    }

    await prisma.quotation.delete({ where: { id } });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Quotation',
      entityId: id,
      changes: { quotationNumber: existing.quotationNumber },
      req,
    });

    res.json({ success: true, message: 'Quotation deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PATCH /api/quotations/:id/status
// ============================================
export const updateQuotationStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid quotation id' });
      return;
    }

    const { status } = req.body;

    const existing = await prisma.quotation.findUnique({
      where: { id },
      select: { id: true, status: true, quotationNumber: true },
    });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Quotation not found' });
      return;
    }

    const allowed = VALID_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(status)) {
      res.status(400).json({
        success: false,
        error: `Cannot transition from ${existing.status} to ${status}. Allowed: [${allowed.join(', ') || 'none — terminal state'}]`,
      });
      return;
    }

    const quotation = await prisma.quotation.update({
      where: { id },
      data: { status: status as Prisma.QuotationUpdateInput['status'] },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'STATUS_CHANGE',
      entity: 'Quotation',
      entityId: id,
      changes: { from: existing.status, to: status, quotationNumber: existing.quotationNumber },
      req,
    });

    res.json({ success: true, data: quotation, message: 'Quotation status updated successfully' });
  } catch (error) {
    next(error);
  }
};

// ============================================
// POST /api/quotations/:id/generate-pdf
// ============================================
export const generateQuotationPDFHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid quotation id' });
      return;
    }

    const [quotation, companySettings] = await Promise.all([
      prisma.quotation.findUnique({
        where: { id },
        include: {
          customer: true,
          inquiry: { select: { id: true, inquiryNumber: true } },
          items: { orderBy: { createdAt: 'asc' } },
        },
      }),
      getCompanySettingsCached(),
    ]);

    if (!quotation) {
      res.status(404).json({ success: false, error: 'Quotation not found' });
      return;
    }
    if (!companySettings) {
      res.status(500).json({ success: false, error: 'Company settings not configured' });
      return;
    }

    // Build per-rate GST breakdowns for PDF.
    // Discount must be applied proportionally per item before computing GST — same formula
    // used in createQuotation (lines 147–153). Without this, per-rate lines show pre-discount
    // taxable values while the grand total (read from DB) is correct → inconsistent PDF.
    const subtotalNum = Number(quotation.subtotal) || 0;
    const discountNum = Number(quotation.discount) || 0;
    const discountRatio = subtotalNum > 0 ? discountNum / subtotalNum : 0;

    const rateMap = new Map<number, { taxableValue: number; cgst: number; sgst: number; igst: number }>();
    for (const item of quotation.items) {
      const tv = Number(item.taxableValue ?? item.unitPrice * item.quantity);
      const discountedTv = tv * (1 - discountRatio);
      const rate = item.gstRate;
      const calc = calculateItemGST(discountedTv, rate, quotation.isIntraState);
      const entry = rateMap.get(rate) ?? { taxableValue: 0, cgst: 0, sgst: 0, igst: 0 };
      entry.taxableValue += discountedTv;
      entry.cgst += calc.cgstAmount;
      entry.sgst += calc.sgstAmount;
      entry.igst += calc.igstAmount;
      rateMap.set(rate, entry);
    }
    const gstBreakdowns: GSTRateBreakdown[] = Array.from(rateMap.entries()).map(([rate, v]) => ({
      rate,
      taxableValue: v.taxableValue,
      cgst: v.cgst,
      sgst: v.sgst,
      igst: v.igst,
    }));

    const normalizeJson = (value: unknown): Array<{ id: number; text: string }> | null => {
      if (!Array.isArray(value)) return null;
      return value
        .map((t, i) => {
          const term = t as { id?: unknown; text?: unknown };
          return { id: Number.isFinite(Number(term.id)) ? Number(term.id) : i + 1, text: typeof term.text === 'string' ? term.text : '' };
        })
        .filter(t => t.text.trim().length > 0);
    };

    const pdfData = {
      quotationNumber: quotation.quotationNumber,
      quotationDate: quotation.createdAt,
      validUntil: quotation.validUntil,
      customer: {
        id: quotation.customer.id,
        name: quotation.customer.name,
        contactPerson: quotation.customer.contactPerson,
        email: quotation.customer.email,
        phone: quotation.customer.phone,
        address: quotation.customer.address,
        city: quotation.customer.city,
        state: quotation.customer.state,
        pincode: quotation.customer.pincode,
        gstin: quotation.customer.gstin,
      },
      items: quotation.items.map((item) => {
        const taxableValue = item.taxableValue ?? item.quantity * item.unitPrice;
        const gstRate = item.gstRate ?? 0;
        const halfRate = gstRate / 2;
        // Fallback: recalculate if stored tax amounts are 0 but rate > 0 (old records before per-item tax fix)
        const cgstAmount = (item.cgstAmount !== 0 || gstRate === 0)
          ? item.cgstAmount
          : quotation.isIntraState ? Math.round(taxableValue * halfRate) / 100 : 0;
        const sgstAmount = (item.sgstAmount !== 0 || gstRate === 0)
          ? item.sgstAmount
          : quotation.isIntraState ? Math.round(taxableValue * halfRate) / 100 : 0;
        const igstAmount = (item.igstAmount !== 0 || gstRate === 0)
          ? item.igstAmount
          : !quotation.isIntraState ? Math.round(taxableValue * gstRate) / 100 : 0;
        return {
          id: item.id,
          productName: item.productName,
          quantity: item.quantity,
          unit: item.unit,
          spec: item.spec,
          unitPrice: item.unitPrice,
          gstRate,
          amount: item.amount,
          hsnCode: item.hsnCode,
          taxableValue,
          make: item.make,
          cgstAmount,
          sgstAmount,
          igstAmount,
        };
      }),
      subtotal: quotation.subtotal,
      gstAmount: quotation.gstAmount,
      totalValue: quotation.totalValue ?? quotation.subtotal + quotation.gstAmount,
      discount: quotation.discount,
      shippingCost: quotation.shippingCost,
      isIntraState: quotation.isIntraState,
      cgstAmount: quotation.cgstAmount,
      sgstAmount: quotation.sgstAmount,
      igstAmount: quotation.igstAmount,
      cgstRate: 9,
      sgstRate: 9,
      igstRate: 18,
      gstBreakdowns,
      notes: quotation.notes,
      placeOfSupply: quotation.placeOfSupply,
      inquiryNumber: quotation.inquiry?.inquiryNumber ?? null,
      companySettings: {
        name: companySettings.name,
        legalName: companySettings.legalName,
        tagline: companySettings.tagline,
        address: companySettings.address,
        addressLine2: companySettings.addressLine2,
        city: companySettings.city,
        state: companySettings.state,
        pincode: companySettings.pincode,
        phone: companySettings.phone,
        email: companySettings.email,
        website: companySettings.website,
        gstin: companySettings.gstin,
        fssaiNo: companySettings.fssaiNo,
        bankName: companySettings.bankName,
        bankAccount: companySettings.bankAccount,
        bankAccountName: companySettings.bankAccountName,
        bankIfsc: companySettings.bankIfsc,
        bankBranch: companySettings.bankBranch,
        bankAccountType: companySettings.bankAccountType,
        upiId: companySettings.upiId,
        authorizedSignatoryName: companySettings.authorizedSignatoryName,
        authorizedSignatoryTitle: companySettings.authorizedSignatoryTitle,
        logoUrl: companySettings.logoUrl,
        quotationTermsConditions: normalizeJson(companySettings.quotationTermsConditions),
        defaultPaymentTerms: companySettings.defaultPaymentTerms,
        defaultJurisdiction: companySettings.defaultJurisdiction,
      },
    };

    const pdfBuffer = await generateQuotationPDF(pdfData);

    // Upload to file storage (generated-docs container, private)
    const blobName = `quotation-${quotation.quotationNumber.replace(/\//g, '-')}.pdf`;
    await uploadFile(pdfBuffer, CONTAINERS.GENERATED, blobName, 'application/pdf');
    await prisma.quotation.update({ where: { id }, data: { pdfUrl: blobName } });

    await createAuditLog({
      userId: req.user!.id,
      action: 'GENERATE_PDF',
      entity: 'Quotation',
      entityId: id,
      changes: { quotationNumber: quotation.quotationNumber, blobName },
      req,
    });

    // Generate SAS URL for immediate download (valid for 4 hours)
    const pdfUrl = await generateSecureUrl(CONTAINERS.GENERATED, blobName, 240, 'inline');

    res.json({
      success: true,
      message: 'Quotation PDF generated successfully. Use the `url` to view or download.',
      data: {
        blobName,
        url: pdfUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getQuotationPdfUrl = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid quotation id' });
      return;
    }
    const quotation = await prisma.quotation.findUnique({ where: { id }, select: { id: true, pdfUrl: true } });
    if (!quotation) {
      res.status(404).json({ success: false, error: 'Quotation not found' });
      return;
    }
    if (!quotation.pdfUrl) {
      res.status(404).json({ success: false, error: 'PDF has not been generated for this quotation yet' });
      return;
    }
    const url = await generateSecureUrl(CONTAINERS.GENERATED, quotation.pdfUrl, 720, 'inline');
    res.json({ success: true, data: { url, expiresInMinutes: 720 } });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/quotations/next-quotation-number
// ============================================
export const getNextQuotationNumber = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const quotationNumber = await peekNextNumber('QT', new Date());
    res.json({ success: true, data: { quotationNumber } });
  } catch (error) {
    next(error);
  }
};
