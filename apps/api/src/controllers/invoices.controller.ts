import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import { getNextNumber, peekNextNumber, getFinancialYear, getFyDateRange } from '../utils/number-generator';
import {
  isIntraStateSupply,
  calculateInvoiceGST,
  calculateItemGST,
  parseGstRate,
  getStateCode,
  GSTValidationError,
} from '../utils/gst-calculator';
import { generateInvoicePDF as generateInvoicePdfBuffer } from '../services/pdf/invoice-pdf';
import type { GstConfig } from '../services/pdf/types';
import { createAuditLog } from '../utils/audit';
import { MAX_CREATE_ATTEMPTS } from '../utils/constants';
import { parsePagination } from '../utils/pagination';
import { getCompanySettingsCached } from '../utils/cache';
import { uploadFile, generateSecureUrl, CONTAINERS } from '../services/storage';

const getParamString = (value: unknown): string => (typeof value === 'string' ? value : '');

const normalizeTermsConditions = (
  value: unknown
): Array<{ id: number; text: string }> | null => {
  if (!Array.isArray(value)) return null;

  return value
    .map((term, index) => {
      const maybeTerm = term as { id?: unknown; text?: unknown };
      const parsedId = Number(maybeTerm.id);
      return {
        id: Number.isFinite(parsedId) ? parsedId : index + 1,
        text: typeof maybeTerm.text === 'string' ? maybeTerm.text : '',
      };
    })
    .filter((term) => term.text.trim().length > 0);
};

const normalizeGstConfig = (value: unknown): GstConfig | null => {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const maybeConfig = value as Partial<GstConfig>;
  const cgstRate = typeof maybeConfig.cgstRate === 'number' ? maybeConfig.cgstRate : 9;
  const sgstRate = typeof maybeConfig.sgstRate === 'number' ? maybeConfig.sgstRate : 9;
  const igstRate = typeof maybeConfig.igstRate === 'number' ? maybeConfig.igstRate : 18;
  const splitGst = typeof maybeConfig.splitGst === 'boolean' ? maybeConfig.splitGst : true;

  return { cgstRate, sgstRate, igstRate, splitGst };
};

// ============================================
// GET /api/invoices
// ============================================
export const getInvoices = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { page, take, skip } = parsePagination(req.query);
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const customerId = typeof req.query.customerId === 'string' ? req.query.customerId : '';
    const search = typeof req.query.search === 'string' ? req.query.search : '';

    const where: Prisma.InvoiceWhereInput = {};

    if (status) {
      where.status = status as Prisma.InvoiceWhereInput['status'];
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
        { customer: { email: { contains: search, mode: 'insensitive' } } },
        { customer: { gstin: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              contactPerson: true,
              email: true,
              phone: true,
              gstin: true,
            },
          },
          _count: { select: { items: true } },
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    res.json({
      success: true,
      data: invoices,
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
// POST /api/invoices
// ============================================
export const createInvoice = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { customerId, invoiceDate, dueDate, discount, shippingCost, notes, items, reverseCharge, eWayBillNo, dispatchDate, vehicleNo } = req.body;

    const invoiceDateObj = invoiceDate ? new Date(invoiceDate) : new Date();

    // Validate invoiceDate is within the current financial year
    const currentFY = getFinancialYear();
    const { start: fyStart, end: fyEnd } = getFyDateRange(currentFY);
    if (invoiceDateObj < fyStart || invoiceDateObj > fyEnd) {
      res.status(400).json({
        success: false,
        error: 'INVOICE_DATE_OUTSIDE_FY',
        message: `Invoice date must be within the current financial year (${currentFY}: ${fyStart.toISOString().split('T')[0]} to ${fyEnd.toISOString().split('T')[0]})`,
      });
      return;
    }

    // Validate dueDate >= invoiceDate whenever dueDate is provided
    if (dueDate) {
      const dueDateObj = new Date(dueDate);
      if (dueDateObj < invoiceDateObj) {
        res.status(400).json({
          success: false,
          error: 'DUE_DATE_INVALID',
          message: 'Due date must be on or after invoice date',
        });
        return;
      }
    }

    // Fetch read-only dependencies before entering the transaction (fix #14)
    const [customer, companySettings] = await Promise.all([
      prisma.customer.findUnique({
        where: { id: customerId },
        select: { id: true, name: true, address: true, city: true, state: true, pincode: true, gstin: true, isActive: true },
      }),
      getCompanySettingsCached(),
    ]);

    if (!customer || !customer.isActive) {
      res.status(404).json({ success: false, error: 'Customer not found or inactive' });
      return;
    }

    if (!customer.state) {
      res.status(400).json({
        success: false,
        error: 'Customer state is required for GST calculation. Please update the customer profile with a valid state.',
      });
      return;
    }

    const companyStateCode = companySettings?.stateCode || '24';
    const customerStateCode = getStateCode(customer.state);
    const isIntraState = isIntraStateSupply(customerStateCode, companyStateCode);

    // getNextNumber is now called INSIDE the transaction so the DocumentCounter
    // increment rolls back if the invoice tx fails — no number gaps on rollback.
    type InvoiceDetail = Prisma.InvoiceGetPayload<{
      include: {
        customer: {
          select: {
            id: true; name: true; contactPerson: true; email: true;
            phone: true; gstin: true; state: true;
          };
        };
        items: true;
      };
    }>;
    let invoice: InvoiceDetail | null = null;
    let createAttempts = 0;

    while (!invoice && createAttempts < MAX_CREATE_ATTEMPTS) {
      try {
        invoice = await prisma.$transaction(async (tx) => {
          const invoiceNumber = await getNextNumber('INV', invoiceDateObj);
          const financialYear = getFinancialYear(invoiceDateObj);

      // Create invoice
      const newInvoice = await tx.invoice.create({
        data: {
          customerId,
          invoiceNumber,
          invoiceDate: invoiceDateObj,
          financialYear,
          status: 'DRAFT',
          subtotal: 0,
          gstAmount: 0,
          totalAmount: 0,
          isIntraState,
          customerName: customer.name,
          customerGstin: customer.gstin,
          customerState: customer.state,
          customerStateCode,
          billingAddress: customer.address,
          shippingAddress: req.body.shippingAddress || customer.address,
          gstin: customer.gstin,
          placeOfSupply: customerStateCode,
          dueDate: dueDate ? new Date(dueDate) : null,
          reverseCharge: reverseCharge || false,
          eWayBillNo: eWayBillNo || null,
          dispatchDate: dispatchDate ? new Date(dispatchDate) : null,
          vehicleNo: vehicleNo || null,
          discount,
          shippingCost,
          notes,
        },
      });

      // Create items (Zod guarantees unitPrice and quantity are numbers — no parseFloat needed)
      const createdInvoiceItems: Array<{
        taxableValue: number | null;
        gstRate: number;
      }> = [];
      if (items && items.length > 0) {
        for (const item of items) {
          const unitPrice = item.unitPrice as number;
          const quantity = item.quantity as number;
          const gstRate = parseGstRate(item.gstRate);

          // Calculate taxable value
          const taxableValue = unitPrice * quantity;

          // Calculate GST for this item
          const gstCalc = calculateItemGST(taxableValue, gstRate, isIntraState);

          await tx.invoiceItem.create({
            data: {
              invoiceId: newInvoice.id,
              productId: (item.productId as string | undefined) ?? null,
              productName: item.productName,
              quantity,
              unit: item.unit,
              spec: item.spec || '',
              unitPrice,
              gstRate,
              hsnCode: item.hsnCode || null,
              taxableValue: gstCalc.taxableValue,
              amount: gstCalc.totalAmount,
              make: item.make || null,
              cgstAmount: gstCalc.cgstAmount,
              sgstAmount: gstCalc.sgstAmount,
              igstAmount: gstCalc.igstAmount,
            },
          });
          createdInvoiceItems.push({ taxableValue: gstCalc.taxableValue, gstRate });
        }
      }

      // Calculate totals from the items we just created (no extra DB round-trip)
      const invoiceItems = createdInvoiceItems;

      const rawSubtotal = invoiceItems.reduce((sum, item) => sum + (item.taxableValue ?? 0), 0);
      const discountAmount = discount || 0;
      const shippingCostAmount = shippingCost || 0;

      // Distribute discount proportionally before GST — discount reduces taxable base (Indian GST law)
      const discountFactor = rawSubtotal > 0 ? (rawSubtotal - discountAmount) / rawSubtotal : 1;
      const itemsForGst = invoiceItems.map((item) => ({
        taxableValue: (item.taxableValue ?? 0) * discountFactor,
        gstRate: item.gstRate,
      }));
      const gstTotals = calculateInvoiceGST(itemsForGst, isIntraState);

      const discountedSubtotal = rawSubtotal - discountAmount;
      const isRCM = reverseCharge || false;
      const rawTotal = isRCM
        ? discountedSubtotal + shippingCostAmount
        : discountedSubtotal + gstTotals.totalGstAmount + shippingCostAmount;
      const roundedTotal = Math.round(rawTotal);
      const roundingAmount = parseFloat((roundedTotal - rawTotal).toFixed(2));
      const totalAmount = roundedTotal;

      // Effective rates for invoice-level storage (weighted average split rate)
      const effectiveCgstRate = isIntraState && gstTotals.taxableValue > 0
        ? (gstTotals.cgstAmount / gstTotals.taxableValue) * 100
        : 0;
      const effectiveSgstRate = isIntraState && gstTotals.taxableValue > 0
        ? (gstTotals.sgstAmount / gstTotals.taxableValue) * 100
        : 0;
      const effectiveIgstRate = !isIntraState && gstTotals.taxableValue > 0
        ? (gstTotals.igstAmount / gstTotals.taxableValue) * 100
        : 0;

      // Update invoice with totals and GST breakdown
      // Note: under RCM, GST amounts are stored for GSTR-1 reporting but excluded from totalAmount
      await tx.invoice.update({
        where: { id: newInvoice.id },
        data: {
          subtotal: rawSubtotal,
          gstAmount: isRCM ? 0 : gstTotals.totalGstAmount,
          cgstAmount: gstTotals.cgstAmount,
          sgstAmount: gstTotals.sgstAmount,
          igstAmount: gstTotals.igstAmount,
          cgstRate: effectiveCgstRate,
          sgstRate: effectiveSgstRate,
          igstRate: effectiveIgstRate,
          roundingAmount,
          totalAmount,
        },
      });

      return tx.invoice.findUnique({
        where: { id: newInvoice.id },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              contactPerson: true,
              email: true,
              phone: true,
              gstin: true,
              state: true,
            },
          },
          items: {
            orderBy: { createdAt: 'asc' },
          },
        },
      });
        });
      } catch (err: unknown) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002' &&
          createAttempts < MAX_CREATE_ATTEMPTS - 1
        ) {
          createAttempts++;
        } else {
          throw err;
        }
      }
    }

    if (!invoice) {
      res.status(409).json({
        success: false,
        error: 'Failed to generate a unique invoice number after retries. Please try again.',
      });
      return;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Invoice',
      entityId: invoice.id,
      after: { invoiceNumber: invoice.invoiceNumber, customerId: invoice.customerId, status: invoice.status },
      req,
    });

    res.status(201).json({
      success: true,
      data: invoice,
      message: 'Invoice created successfully',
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
// GET /api/invoices/next-invoice-number
// ============================================
export const getNextInvoiceNumber = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const invoiceDate = req.query.date ? new Date(req.query.date as string) : new Date();

    // Validate requested date is within the current financial year
    const currentFY = getFinancialYear();
    const { start: fyStart, end: fyEnd } = getFyDateRange(currentFY);
    if (invoiceDate < fyStart || invoiceDate > fyEnd) {
      res.status(400).json({
        success: false,
        error: 'INVOICE_DATE_OUTSIDE_FY',
        message: `Invoice date must be within the current financial year (${currentFY}: ${fyStart.toISOString().split('T')[0]} to ${fyEnd.toISOString().split('T')[0]})`,
      });
      return;
    }

    const nextNumber = await peekNextNumber('INV', invoiceDate);

    res.json({
      success: true,
      data: {
        nextInvoiceNumber: nextNumber,
        financialYear: getFinancialYear(invoiceDate),
      },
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
// GET /api/invoices/:id
// ============================================
export const getInvoice = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid invoice id' });
      return;
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            contactPerson: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            state: true,
            pincode: true,
            gstin: true,
          },
        },
        items: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!invoice) {
      res.status(404).json({
        success: false,
        error: 'Invoice not found',
      });
      return;
    }

    res.json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/invoices/:id
// ============================================
export const updateInvoice = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid invoice id' });
      return;
    }

    // Check current status
    const currentInvoice = await prisma.invoice.findUnique({
      where: { id },
    });

    if (!currentInvoice) {
      res.status(404).json({
        success: false,
        error: 'Invoice not found',
      });
      return;
    }

    // Only allow updating DRAFT invoices
    if (currentInvoice.status !== 'DRAFT') {
      res.status(400).json({
        success: false,
        error: 'Can only update DRAFT invoices',
      });
      return;
    }

    const { customerId, invoiceDate, dueDate, discount, shippingCost, notes, items, reverseCharge, eWayBillNo, dispatchDate, vehicleNo } = req.body;

    // Validate invoiceDate is within the current financial year if provided
    if (invoiceDate) {
      const invoiceDateObj = new Date(invoiceDate);
      const currentFY = getFinancialYear();
      const { start: fyStart, end: fyEnd } = getFyDateRange(currentFY);
      if (invoiceDateObj < fyStart || invoiceDateObj > fyEnd) {
        res.status(400).json({
          success: false,
          error: 'INVOICE_DATE_OUTSIDE_FY',
          message: `Invoice date must be within the current financial year (${currentFY}: ${fyStart.toISOString().split('T')[0]} to ${fyEnd.toISOString().split('T')[0]})`,
        });
        return;
      }
    }

    const invoice = await prisma.$transaction(async (tx) => {
      // Update invoice
      const updatedInvoice = await tx.invoice.update({
        where: { id },
        data: {
          customerId,
          invoiceDate: invoiceDate ? new Date(invoiceDate) : undefined,
          dueDate: dueDate !== undefined ? (dueDate ? new Date(dueDate) : null) : undefined,
          discount,
          shippingCost,
          notes,
          reverseCharge: reverseCharge !== undefined ? reverseCharge : undefined,
          eWayBillNo: eWayBillNo !== undefined ? eWayBillNo : undefined,
          dispatchDate: dispatchDate ? new Date(dispatchDate) : undefined,
          vehicleNo: vehicleNo !== undefined ? vehicleNo : undefined,
        },
      });

      // Update items if provided — upsert by ID to preserve existing item IDs
      let finalInvoiceItems: Array<{ taxableValue: number | null; gstRate: number }> = [];
      if (items && Array.isArray(items)) {
        const isIntraState = updatedInvoice.isIntraState;
        const incomingIds = items.filter((i) => i.id).map((i) => i.id as string);

        // Delete items removed from the list
        await tx.invoiceItem.deleteMany({
          where: {
            invoiceId: id,
            ...(incomingIds.length > 0 ? { id: { notIn: incomingIds } } : {}),
          },
        });

        for (const item of items) {
          const unitPrice = item.unitPrice as number;
          const quantity = item.quantity as number;
          const gstRate = parseGstRate(item.gstRate);
          const taxableValue = unitPrice * quantity;
          const gstCalc = calculateItemGST(taxableValue, gstRate, isIntraState);

          const itemData = {
            productId: (item.productId as string | undefined) ?? null,
            productName: item.productName,
            quantity,
            unit: item.unit,
            spec: item.spec || '',
            unitPrice,
            gstRate,
            hsnCode: item.hsnCode || null,
            taxableValue: gstCalc.taxableValue,
            amount: gstCalc.totalAmount,
            make: item.make || null,
            cgstAmount: gstCalc.cgstAmount,
            sgstAmount: gstCalc.sgstAmount,
            igstAmount: gstCalc.igstAmount,
          };

          if (item.id) {
            await tx.invoiceItem.update({
              where: { id: item.id },
              data: itemData,
            });
          } else {
            await tx.invoiceItem.create({
              data: { invoiceId: id, ...itemData },
            });
          }
          finalInvoiceItems.push({ taxableValue: gstCalc.taxableValue, gstRate });
        }
      } else {
        // Items not provided — fetch existing ones from DB
        finalInvoiceItems = await tx.invoiceItem.findMany({
          where: { invoiceId: id },
        });
      }

      // Recalculate totals from the items we just updated/created (no extra DB round-trip when items provided)
      const invoiceItems = finalInvoiceItems;

      const rawSubtotal = invoiceItems.reduce((sum, item) => sum + (item.taxableValue ?? 0), 0);
      const discountAmount = discount || 0;
      const shippingCostAmount = shippingCost || 0;

      // Distribute discount proportionally before GST — discount reduces taxable base (Indian GST law)
      const discountFactor = rawSubtotal > 0 ? (rawSubtotal - discountAmount) / rawSubtotal : 1;
      const itemsForGst = invoiceItems.map((item) => ({
        taxableValue: (item.taxableValue ?? 0) * discountFactor,
        gstRate: item.gstRate,
      }));
      const gstTotals = calculateInvoiceGST(itemsForGst, updatedInvoice.isIntraState);

      const discountedSubtotal = rawSubtotal - discountAmount;
      const isRCM = updatedInvoice.reverseCharge || false;
      const rawTotal = isRCM
        ? discountedSubtotal + shippingCostAmount
        : discountedSubtotal + gstTotals.totalGstAmount + shippingCostAmount;
      const roundedTotal = Math.round(rawTotal);
      const roundingAmount = parseFloat((roundedTotal - rawTotal).toFixed(2));
      const totalAmount = roundedTotal;

      const effectiveCgstRate = updatedInvoice.isIntraState && gstTotals.taxableValue > 0
        ? (gstTotals.cgstAmount / gstTotals.taxableValue) * 100
        : 0;
      const effectiveSgstRate = updatedInvoice.isIntraState && gstTotals.taxableValue > 0
        ? (gstTotals.sgstAmount / gstTotals.taxableValue) * 100
        : 0;
      const effectiveIgstRate = !updatedInvoice.isIntraState && gstTotals.taxableValue > 0
        ? (gstTotals.igstAmount / gstTotals.taxableValue) * 100
        : 0;

      return tx.invoice.update({
        where: { id },
        data: {
          subtotal: rawSubtotal,
          gstAmount: isRCM ? 0 : gstTotals.totalGstAmount,
          cgstAmount: gstTotals.cgstAmount,
          sgstAmount: gstTotals.sgstAmount,
          igstAmount: gstTotals.igstAmount,
          cgstRate: effectiveCgstRate,
          sgstRate: effectiveSgstRate,
          igstRate: effectiveIgstRate,
          roundingAmount,
          totalAmount,
        },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              contactPerson: true,
              email: true,
              phone: true,
              gstin: true,
              state: true,
            },
          },
          items: {
            orderBy: { createdAt: 'asc' },
          },
        },
      });
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Invoice',
      entityId: id,
      before: {
        customerId: currentInvoice.customerId,
        invoiceDate: currentInvoice.invoiceDate,
        dueDate: currentInvoice.dueDate,
        discount: currentInvoice.discount,
        shippingCost: currentInvoice.shippingCost,
        notes: currentInvoice.notes,
      },
      after: {
        customerId,
        invoiceDate,
        dueDate,
        discount,
        shippingCost,
        notes,
      },
      req,
    });

    res.json({
      success: true,
      data: invoice,
      message: 'Invoice updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// DELETE /api/invoices/:id
// ============================================
export const deleteInvoice = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid invoice id' });
      return;
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id },
    });

    if (!invoice) {
      res.status(404).json({
        success: false,
        error: 'Invoice not found',
      });
      return;
    }

    // Only allow deleting DRAFT invoices
    if (invoice.status !== 'DRAFT') {
      res.status(400).json({
        success: false,
        error: 'Can only delete DRAFT invoices',
      });
      return;
    }

    await prisma.invoice.delete({
      where: { id },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Invoice',
      entityId: id,
      before: { invoiceNumber: invoice.invoiceNumber, status: invoice.status },
      req,
    });

    res.json({
      success: true,
      message: 'Invoice deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// POST /api/invoices/:id/generate-pdf
// ============================================
export const generateInvoicePDF = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid invoice id' });
      return;
    }

    // Fetch invoice, customer, and company settings
    const [invoice, companySettings] = await Promise.all([
      prisma.invoice.findUnique({
        where: { id },
        include: {
          customer: {
            select: {
              name: true,
              contactPerson: true,
              address: true,
              city: true,
              state: true,
              pincode: true,
              gstin: true,
              phone: true,
              email: true,
            },
          },
          items: {
            orderBy: { createdAt: 'asc' },
            include: {
              product: {
                select: {
                  sellingPrice: true,
                },
              },
            },
          },
        },
      }),
      getCompanySettingsCached(),
    ]);

    if (!invoice) {
      res.status(404).json({
        success: false,
        error: 'Invoice not found',
      });
      return;
    }

    // Only allow PDF generation for DRAFT or FINALIZED invoices
    if (invoice.status !== 'DRAFT' && invoice.status !== 'FINALIZED') {
      res.status(400).json({
        success: false,
        error: 'INVOICE_STATUS_INVALID',
        message: `Cannot generate PDF for invoice in '${invoice.status}' status.`,
      });
      return;
    }

    if (!companySettings) {
      res.status(500).json({
        success: false,
        error: 'COMPANY_SETTINGS_MISSING',
        message: 'Company settings not configured. Please set up company settings before generating invoices.',
      });
      return;
    }

    const settings = companySettings;

    // Generate PDF using stored snapshot fields from Invoice record — do NOT recalculate GST
    const pdfBuffer = await generateInvoicePdfBuffer({
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate,
      customer: invoice.status === 'FINALIZED'
        ? {
            ...invoice.customer,
            name: invoice.customerName ?? invoice.customer.name,
            gstin: invoice.customerGstin ?? invoice.customer.gstin,
            state: invoice.customerState ?? invoice.customer.state,
            address: invoice.billingAddress ?? invoice.customer.address,
          }
        : invoice.customer,
      items: invoice.items.map((item) => {
        const taxableValue = item.taxableValue ?? item.quantity * item.unitPrice;
        const gstRate = item.gstRate ?? 0;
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
          cgstAmount: item.cgstAmount,
          sgstAmount: item.sgstAmount,
          igstAmount: item.igstAmount,
          mrp: item.product?.sellingPrice ?? null,
        };
      }),
      subtotal: invoice.subtotal,
      gstAmount: invoice.gstAmount,
      totalAmount: invoice.totalAmount,
      discount: invoice.discount,
      shippingCost: invoice.shippingCost,
      isIntraState: invoice.isIntraState,
      cgstAmount: invoice.cgstAmount,
      sgstAmount: invoice.sgstAmount,
      igstAmount: invoice.igstAmount,
      cgstRate: invoice.cgstRate,
      sgstRate: invoice.sgstRate,
      companySettings: {
        ...settings,
        gstConfig: normalizeGstConfig(settings.gstConfig),
        termsConditions: normalizeTermsConditions(settings.termsConditions),
        invoiceTermsConditions: normalizeTermsConditions(settings.invoiceTermsConditions ?? settings.termsConditions),
        quotationTermsConditions: normalizeTermsConditions(settings.quotationTermsConditions),
        poTermsConditions: normalizeTermsConditions(settings.poTermsConditions),
      },
      reverseCharge: invoice.reverseCharge,
      eWayBillNo: invoice.eWayBillNo,
      dispatchDate: invoice.dispatchDate,
      vehicleNo: invoice.vehicleNo,
      billingAddress: invoice.billingAddress,
      shippingAddress: invoice.shippingAddress,
      notes: invoice.notes,
      customerStateCode: invoice.customerStateCode,
      placeOfSupply: invoice.placeOfSupply ?? invoice.customerStateCode,
      roundingAmount: invoice.roundingAmount,
      dueDate: invoice.dueDate,
    });

    // Upload PDF to file storage (generated-docs container, private)
    const [invoiceDateIso = ''] = invoice.invoiceDate.toISOString().split('T');
    const invoiceDateStr = invoiceDateIso.replace(/-/g, '');
    const blobName = `INV-${invoice.invoiceNumber.replace(/\//g, '-')}-${invoiceDateStr}.pdf`;

    await uploadFile(pdfBuffer, CONTAINERS.GENERATED, blobName, 'application/pdf');

    // Transition DRAFT → FINALIZED; re-generation of FINALIZED keeps current status
    const updatedInvoice = await prisma.invoice.update({
      where: { id },
      data: {
        status: invoice.status === 'DRAFT' ? 'FINALIZED' : invoice.status,
        pdfUrl: blobName,
      },
      include: {
        customer: true,
        items: true,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Invoice',
      entityId: id,
      changes: { invoiceNumber: invoice.invoiceNumber, blobName },
      req,
    });

    // Generate SAS URL for immediate download (valid for 4 hours)
    const pdfUrl = await generateSecureUrl(CONTAINERS.GENERATED, blobName, 240, 'inline');

    res.json({
      success: true,
      message: 'PDF generated successfully. Use the `url` to view or download.',
      data: {
        invoice: updatedInvoice,
        blobName,
        url: pdfUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getInvoicePdfUrl = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid invoice id' });
      return;
    }
    const invoice = await prisma.invoice.findUnique({ where: { id }, select: { id: true, pdfUrl: true } });
    if (!invoice) {
      res.status(404).json({ success: false, error: 'Invoice not found' });
      return;
    }
    if (!invoice.pdfUrl) {
      res.status(404).json({ success: false, error: 'PDF has not been generated for this invoice yet' });
      return;
    }
    const url = await generateSecureUrl(CONTAINERS.GENERATED, invoice.pdfUrl, 720, 'inline');
    res.json({ success: true, data: { url, expiresInMinutes: 720 } });
  } catch (error) {
    next(error);
  }
};

