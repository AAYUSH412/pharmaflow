import { Response, NextFunction } from 'express';
import { Prisma } from '@repo/database';
import { AuthRequest } from '../middleware/auth';
import { prisma } from '@repo/database';
import { generatePurchaseOrderPDF as generatePurchaseOrderPdfBuffer } from '../services/pdf/purchase-order-pdf';
import { calculateInvoiceGST, calculateItemGST, isIntraStateSupply, GSTConfig } from '../utils/gst-calculator';
import { getNextNumber, peekNextNumber } from '../utils/number-generator';
import { createAuditLog } from '../utils/audit';
import { uploadFile, generateSecureUrl, deleteFile, CONTAINERS } from '../services/storage';
import { parsePagination } from '../utils/pagination';
import { getCompanySettingsCached } from '../utils/cache';
import logger from '../utils/logger';

class POValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'POValidationError';
  }
}

// Status transitions for Purchase Orders — PARTIAL_DELIVERY and COMPLETED are only reachable via /receive
const VALID_PO_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['SENT', 'CANCELLED'],
  SENT: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CANCELLED'],
  PARTIAL_DELIVERY: [], // must use /receive for COMPLETED; goods already received → no manual cancellation
  COMPLETED: [],
  CANCELLED: [],
};

const getParamString = (value: unknown): string => (typeof value === 'string' ? value : '');

export const getPurchaseOrders = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const supplierId = typeof req.query.supplierId === 'string' ? req.query.supplierId : '';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.PurchaseOrderWhereInput = {};

    if (status) {
      where.status = status as Prisma.PurchaseOrderWhereInput['status'];
    }

    if (supplierId) {
      where.supplierId = supplierId;
    }

    if (search) {
      where.OR = [
        { poNumber: { contains: search, mode: 'insensitive' } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
        { supplier: { email: { contains: search, mode: 'insensitive' } } },
        { supplier: { contactPerson: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [purchaseOrders, total] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
              contactPerson: true,
              email: true,
              phone: true,
            },
          },
          items: true,
          _count: {
            select: {
              payments: true,
            },
          },
        },
      }),
      prisma.purchaseOrder.count({ where }),
    ]);

    res.json({
      success: true,
      data: purchaseOrders,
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

export const createPurchaseOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      supplierId, expectedDate, discount, shippingCost, notes, items,
      transportName, transportMode, transportVehicleNo,
      placeOfSupply, eWayBillNo, isReverseCharge,
    } = req.body;

    // Pre-fetch supplier state and company state for intra/inter-state determination
    const [supplier, companySettings] = await Promise.all([
      prisma.supplier.findUnique({ where: { id: supplierId }, select: { state: true, isActive: true } }),
      prisma.companySettings.findFirst({ select: { state: true, gstConfig: true } }),
    ]);

    if (!supplier || !supplier.isActive) {
      res.status(404).json({ success: false, error: 'Supplier not found or inactive' });
      return;
    }

    const intraState = isIntraStateSupply(supplier.state, companySettings?.state);

    // Create PO with items in a transaction
    const purchaseOrder = await prisma.$transaction(async (tx) => {
      // Generate PO number with financial year format: PO/YY-YY/NNNNN
      const poNumber = await getNextNumber('PO');

      // Create purchase order
      const newPO = await tx.purchaseOrder.create({
        data: {
          supplierId,
          poNumber,
          expectedDate: expectedDate ? new Date(expectedDate) : undefined,
          discount,
          shippingCost,
          notes,
          transportName,
          transportMode,
          transportVehicleNo,
          placeOfSupply,
          eWayBillNo,
          isReverseCharge: isReverseCharge ?? false,
          isIntraState: intraState,
          status: 'DRAFT',
        },
      });

      // Create items with taxableValue for consistent GST calculation
      if (items && items.length > 0) {
        await tx.purchaseOrderItem.createMany({
          data: items.map((item: any) => {
            const gstRate = item.gstRate || 12;
            const taxableValue = item.taxableValue ?? item.quantity * item.unitPrice;
            const amount = item.amount ?? taxableValue * (1 + gstRate / 100);
            const gstCalc = calculateItemGST(taxableValue, gstRate, intraState);

            return {
              purchaseOrderId: newPO.id,
              rawMaterialId: item.rawMaterialId || null,
              productName: item.productName,
              make: item.make || null,
              hsnCode: item.hsnCode || null,
              quantity: item.quantity,
              unit: item.unit,
              spec: item.spec || '',
              unitPrice: item.unitPrice,
              taxableValue,
              gstRate,
              amount,
              cgstAmount: gstCalc.cgstAmount,
              sgstAmount: gstCalc.sgstAmount,
              igstAmount: gstCalc.igstAmount,
            };
          }),
        });

        // Recalculate totals using input items directly (no extra DB round-trip)
        const gstItems = items.map((item: any) => ({
          taxableValue: item.taxableValue ?? item.quantity * item.unitPrice,
          gstRate: item.gstRate || 12,
        }));
        const gstTotals = calculateInvoiceGST(gstItems, intraState);
        const discountAmount = discount || 0;
        const shippingAmount = shippingCost || 0;
        const totalValue = gstTotals.taxableValue + gstTotals.totalGstAmount - discountAmount + shippingAmount;

        // Persist GST breakdown alongside totals
        await tx.purchaseOrder.update({
          where: { id: newPO.id },
          data: {
            subtotal: gstTotals.taxableValue,
            cgstAmount: gstTotals.cgstAmount,
            sgstAmount: gstTotals.sgstAmount,
            igstAmount: gstTotals.igstAmount,
            gstAmount: gstTotals.totalGstAmount,
            totalValue,
          },
        });

        return tx.purchaseOrder.findUnique({
          where: { id: newPO.id },
          include: {
            supplier: {
              select: {
                id: true,
                name: true,
                contactPerson: true,
                email: true,
              },
            },
            items: true,
          },
        });
      }

      return newPO;
    });

    if (!purchaseOrder) {
      res.status(404).json({
        success: false,
        error: 'Failed to create purchase order',
      });
      return;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'PurchaseOrder',
      entityId: purchaseOrder.id,
      changes: { poNumber: purchaseOrder.poNumber, supplierId, totalValue: purchaseOrder.totalValue },
      req,
    });

    res.status(201).json({
      success: true,
      data: purchaseOrder,
      message: 'Purchase order created successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getPurchaseOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid purchase order id' });
      return;
    }

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            contactPerson: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            state: true,
            gstin: true,
          },
        },
        items: true,
        payments: {
          orderBy: { paymentDate: 'desc' },
        },
      },
    });

    if (!purchaseOrder) {
      res.status(404).json({
        success: false,
        error: 'Purchase order not found',
      });
      return;
    }

    res.json({
      success: true,
      data: purchaseOrder,
    });
  } catch (error) {
    next(error);
  }
};

export const updatePurchaseOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid purchase order id' });
      return;
    }
    // Reject direct status writes — state-machine transitions must go through PUT /:id/status
    if ('status' in req.body) {
      res.status(400).json({
        success: false,
        error: 'Direct status update is not allowed. Use the status endpoint instead.',
      });
      return;
    }

    // Only allow editing DRAFT purchase orders
    const existing = await prisma.purchaseOrder.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        error: 'Purchase order not found',
      });
      return;
    }

    if (existing.status !== 'DRAFT') {
      res.status(400).json({
        success: false,
        error: `Only DRAFT purchase orders can be edited. Current status: ${existing.status}`,
      });
      return;
    }

    const {
      supplierId, expectedDate, discount, shippingCost, notes,
      transportName, transportMode, transportVehicleNo,
      placeOfSupply, eWayBillNo, isReverseCharge,
    } = req.body;

    // Recompute intra/inter-state when supplier changes
    let intraStateUpdate: { isIntraState: boolean } | Record<string, never> = {};
    if (supplierId && supplierId !== existing.id) {
      const [newSupplier, companySettings] = await Promise.all([
        prisma.supplier.findUnique({ where: { id: supplierId }, select: { state: true, isActive: true } }),
        prisma.companySettings.findFirst({ select: { state: true } }),
      ]);
      if (!newSupplier || !newSupplier.isActive) {
        res.status(404).json({ success: false, error: 'Supplier not found or inactive' });
        return;
      }
      intraStateUpdate = { isIntraState: isIntraStateSupply(newSupplier.state, companySettings?.state) };
    }

    const purchaseOrder = await prisma.purchaseOrder.update({
      where: { id },
      data: {
        supplierId,
        expectedDate: expectedDate ? new Date(expectedDate) : undefined,
        discount,
        shippingCost,
        notes,
        transportName,
        transportMode,
        transportVehicleNo,
        placeOfSupply,
        eWayBillNo,
        isReverseCharge,
        ...intraStateUpdate,
      },
      include: {
        items: true,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'PurchaseOrder',
      entityId: purchaseOrder.id,
      changes: { supplierId, expectedDate, discount, shippingCost, notes, placeOfSupply, eWayBillNo, isReverseCharge },
      req,
    });

    res.json({
      success: true,
      data: purchaseOrder,
      message: 'Purchase order updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const deletePurchaseOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid purchase order id' });
      return;
    }

    // Only allow deleting draft POs
    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!purchaseOrder) {
      res.status(404).json({
        success: false,
        error: 'Purchase order not found',
      });
      return;
    }

    if (purchaseOrder.status !== 'DRAFT') {
      res.status(400).json({
        success: false,
        error: 'Only draft purchase orders can be deleted',
      });
      return;
    }

    // Delete associated PDF from file storage before removing the record
    if (purchaseOrder.pdfUrl) {
      try {
        await deleteFile(CONTAINERS.GENERATED, purchaseOrder.pdfUrl);
      } catch (err) {
        // Log but don't block deletion if blob is already missing
        logger.warn({ err, poId: id, blobName: purchaseOrder.pdfUrl }, 'Failed to delete PO PDF from Azure; continuing with DB deletion');
      }
    }

    await prisma.purchaseOrder.delete({
      where: { id },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'PurchaseOrder',
      entityId: purchaseOrder.id,
      changes: { poNumber: purchaseOrder.poNumber, status: purchaseOrder.status },
      req,
    });

    res.json({
      success: true,
      message: 'Purchase order deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const updatePurchaseOrderStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid purchase order id' });
      return;
    }
    const { status } = req.body;

    const existing = await prisma.purchaseOrder.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      res.status(404).json({ success: false, error: 'Purchase order not found' });
      return;
    }

    const allowed = VALID_PO_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(status)) {
      throw new POValidationError(
        `Invalid status transition from '${existing.status}' to '${status}'. Allowed: [${allowed.join(', ') || 'none'}]`
      );
    }

    const purchaseOrder = await prisma.purchaseOrder.update({
      where: { id },
      data: { status },
      include: {
        items: true,
        supplier: true,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE_STATUS',
      entity: 'PurchaseOrder',
      entityId: purchaseOrder.id,
      changes: { status: purchaseOrder.status },
      req,
    });

    res.json({
      success: true,
      data: purchaseOrder,
      message: 'Purchase order status updated successfully',
    });
  } catch (error) {
    if (error instanceof POValidationError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
};

// PDF generation helpers

function normalizeGstConfig(value: unknown): GSTConfig {
  if (!value || typeof value !== 'object') {
    return { cgstRate: 9, sgstRate: 9, igstRate: 18, splitGst: true };
  }

  const maybeConfig = value as Partial<GSTConfig>;
  return {
    cgstRate: typeof maybeConfig.cgstRate === 'number' ? maybeConfig.cgstRate : 9,
    sgstRate: typeof maybeConfig.sgstRate === 'number' ? maybeConfig.sgstRate : 9,
    igstRate: typeof maybeConfig.igstRate === 'number' ? maybeConfig.igstRate : 18,
    splitGst: typeof maybeConfig.splitGst === 'boolean' ? maybeConfig.splitGst : true,
  };
}

function normalizeTermsConditions(
  value: unknown
): Array<{ id: number; text: string }> | null {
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
}


function makePdfFilename(poNumber: string, orderDate: Date): string {
  const [isoDate = ''] = orderDate.toISOString().split('T');
  const dateStr = isoDate.replace(/-/g, '');
  const safePO = poNumber.replace(/[/\\:*?"<>|]/g, '_');
  return `PO-${safePO}-${dateStr}.pdf`;
}

export const generatePurchaseOrderPDF = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid purchase order id' });
      return;
    }

    // Fetch PO, Supplier, and CompanySettings in parallel
    const [purchaseOrder, companySettings] = await Promise.all([
      prisma.purchaseOrder.findUnique({
        where: { id },
        include: {
          supplier: {
            select: {
              name: true,
              contactPerson: true,
              address: true,
              city: true,
              state: true,
              pincode: true,
              gstin: true,
              pan: true,
              phone: true,
              email: true,
            },
          },
          items: true,
        },
      }),
      getCompanySettingsCached(),
    ]);

    if (!purchaseOrder) {
      res.status(404).json({
        success: false,
        error: 'Purchase order not found',
      });
      return;
    }

    if (!companySettings) {
      res.status(500).json({
        success: false,
        error: 'Company settings not configured. Please configure company settings before generating a PDF.',
      });
      return;
    }

    const gstCfg = normalizeGstConfig(companySettings.gstConfig);
    const cgstRate = gstCfg.cgstRate;
    const sgstRate = gstCfg.sgstRate;

    const intraState = isIntraStateSupply(purchaseOrder.supplier?.state, companySettings.state);
    const gstItems = purchaseOrder.items.map((item) => ({
      taxableValue: item.taxableValue || item.amount,
      gstRate: item.gstRate,
    }));
    const { cgstAmount, sgstAmount, igstAmount, totalGstAmount, taxableValue: subtotal } = calculateInvoiceGST(gstItems, intraState, gstCfg);

    // Compute per-rate GST breakdown for the PDF totals section
    const rateGroups = new Map<number, number>();
    for (const item of gstItems) {
      rateGroups.set(item.gstRate, (rateGroups.get(item.gstRate) ?? 0) + item.taxableValue);
    }
    const gstBreakdowns = Array.from(rateGroups.entries()).map(([rate, taxableValue]) => {
      const totalGst = Math.round(taxableValue * rate) / 100;
      const half = Math.round(totalGst * 100) / 200;
      return intraState
        ? { rate, taxableValue: Math.round(taxableValue * 100) / 100, cgst: half, sgst: half, igst: 0 }
        : { rate, taxableValue: Math.round(taxableValue * 100) / 100, cgst: 0, sgst: 0, igst: Math.round(totalGst * 100) / 100 };
    });
    const totalAmount = subtotal + totalGstAmount - (purchaseOrder.discount || 0) + (purchaseOrder.shippingCost || 0);

    // Prepare data for PDF generation - match PurchaseOrderPDFData interface
    const transportOption = [
      purchaseOrder.transportName,
      purchaseOrder.transportMode,
      purchaseOrder.transportVehicleNo,
    ].filter(Boolean).join(' - ') || undefined;

    const pdfData = {
      poNumber: purchaseOrder.poNumber,
      poDate: purchaseOrder.orderDate || new Date(),
      expectedDate: purchaseOrder.expectedDate,
      paymentTerm: companySettings.defaultPaymentTerms || '-',
      transportOption,
      remark: purchaseOrder.notes || undefined,
      placeOfSupply: purchaseOrder.placeOfSupply || companySettings.state || undefined,
      eWayBillNo: purchaseOrder.eWayBillNo || undefined,
      isReverseCharge: purchaseOrder.isReverseCharge ?? false,
      subtotal,
      gstAmount: totalGstAmount,
      totalAmount,
      discount: purchaseOrder.discount || undefined,
      shippingCost: purchaseOrder.shippingCost || undefined,
      supplier: purchaseOrder.supplier,
      items: purchaseOrder.items.map((item) => {
        const taxableValue = item.taxableValue || item.amount;
        const gstRate = item.gstRate || 0;
        return {
          id: item.id,
          productName: item.productName,
          hsnCode: item.hsnCode || null,
          quantity: item.quantity,
          unit: item.unit,
          spec: item.spec,
          unitPrice: item.unitPrice,
          taxableValue,
          gstRate,
          amount: item.amount,
          cgstAmount: item.cgstAmount,
          sgstAmount: item.sgstAmount,
          igstAmount: item.igstAmount,
        };
      }),
      companyLogoUrl: companySettings.logoUrl || undefined,
      // GST breakdown
      isIntraState: intraState,
      cgstAmount,
      sgstAmount,
      igstAmount,
      gstBreakdowns,
      cgstRate,
      sgstRate,
      companySettings: {
        ...companySettings,
        gstConfig: gstCfg,
        termsConditions: normalizeTermsConditions(companySettings.termsConditions),
        poTermsConditions: normalizeTermsConditions(companySettings.poTermsConditions),
      } as any,
    };

    // Generate PDF
    const pdfBuffer = await generatePurchaseOrderPdfBuffer(pdfData);

    // Upload to file storage (generated-docs container, private)
    const blobName = makePdfFilename(purchaseOrder.poNumber, purchaseOrder.orderDate ?? new Date());
    await uploadFile(pdfBuffer, CONTAINERS.GENERATED, blobName, 'application/pdf');

    // Persist the blobName so pdf-url can retrieve a SAS link later
    await prisma.purchaseOrder.update({
      where: { id },
      data: { pdfUrl: blobName },
    });

    // Generate SAS URL for immediate download (valid for 4 hours)
    const pdfUrl = await generateSecureUrl(CONTAINERS.GENERATED, blobName, 240, 'inline');

    res.json({
      success: true,
      message: 'PDF generated successfully. Use the `url` to view or download.',
      data: {
        blobName,
        url: pdfUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPurchaseOrderPdfUrl = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid purchase order id' });
      return;
    }
    const po = await prisma.purchaseOrder.findUnique({ where: { id }, select: { id: true, pdfUrl: true } });
    if (!po) {
      res.status(404).json({ success: false, error: 'Purchase order not found' });
      return;
    }
    if (!po.pdfUrl) {
      res.status(404).json({ success: false, error: 'PDF has not been generated for this purchase order yet' });
      return;
    }
    const url = await generateSecureUrl(CONTAINERS.GENERATED, po.pdfUrl, 720, 'inline');
    res.json({ success: true, data: { url, expiresInMinutes: 720 } });
  } catch (error) {
    next(error);
  }
};

export const receivePurchaseOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid purchase order id' });
      return;
    }
    const { items } = req.body; // Array of { itemId, receivedQty }

    const purchaseOrder = await prisma.$transaction(async (tx) => {
      // Get the purchase order
      const po = await tx.purchaseOrder.findUnique({
        where: { id },
        include: { items: true, supplier: true },
      });

      if (!po) {
        throw new POValidationError('Purchase order not found');
      }

      // Only allow receipt for POs that are confirmed or partially delivered
      const receivableStatuses: Prisma.PurchaseOrderWhereInput['status'][] = ['CONFIRMED', 'PARTIAL_DELIVERY'];
      if (!receivableStatuses.includes(po.status)) {
        throw new POValidationError(
          `Cannot receive goods for a purchase order with status '${po.status}'. Must be CONFIRMED or PARTIAL_DELIVERY.`
        );
      }

      // Update received quantities and stock
      for (const itemUpdate of items) {
        const { itemId, receivedQty } = itemUpdate;

        const poItemBefore = po.items.find((i) => i.id === itemId);
        if (!poItemBefore) {
          throw new POValidationError(`PO item ${itemId} not found`);
        }

        // Validate cumulative received + delta does not exceed ordered quantity
        if (poItemBefore.receivedQty + receivedQty > poItemBefore.quantity) {
          throw new POValidationError(
            `Received quantity (${poItemBefore.receivedQty + receivedQty}) would exceed ordered quantity (${poItemBefore.quantity}) for item ${poItemBefore.productName}`
          );
        }

        // Optimistic lock: only update if receivedQty hasn't changed since we read it
        const updateResult = await tx.purchaseOrderItem.updateMany({
          where: {
            id: itemId,
            receivedQty: { equals: poItemBefore.receivedQty },
          },
          data: { receivedQty: { increment: receivedQty } },
        });
        if (updateResult.count === 0) {
          throw new POValidationError(
            `Concurrent modification detected on item ${poItemBefore.productName}. Please refresh and try again.`
          );
        }

        // If raw material is linked, update stock
        if (poItemBefore.rawMaterialId) {
          await tx.rawMaterial.update({
            where: { id: poItemBefore.rawMaterialId },
            data: {
              currentStock: {
                increment: receivedQty,
              },
            },
          });

          // Create stock movement record
          await tx.stockMovement.create({
            data: {
              rawMaterialId: poItemBefore.rawMaterialId,
              type: 'IN_PURCHASE' as Prisma.StockMovementCreateInput['type'],
              quantity: receivedQty,
              unit: poItemBefore.unit,
              reference: po.poNumber,
              notes: `Received against PO ${po.poNumber}`,
            },
          });
        }
      }

      // Check if all items are fully received
      const allItems = await tx.purchaseOrderItem.findMany({
        where: { purchaseOrderId: id },
      });

      const allReceived = allItems.every(
        (item) => item.receivedQty >= item.quantity
      );

      // Update PO status if all items received
      if (allReceived) {
        await tx.purchaseOrder.update({
          where: { id },
          data: { status: 'COMPLETED' },
        });
      } else {
        // Check if partial delivery
        const anyReceived = allItems.some((item) => item.receivedQty > 0);
        if (anyReceived) {
          await tx.purchaseOrder.update({
            where: { id },
            data: { status: 'PARTIAL_DELIVERY' },
          });
        }
      }

      return tx.purchaseOrder.findUnique({
        where: { id },
        include: {
          items: true,
          supplier: true,
        },
      });
    });

    if (!purchaseOrder) {
      res.status(404).json({
        success: false,
        error: 'Failed to receive purchase order',
      });
      return;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'RECEIVE',
      entity: 'PurchaseOrder',
      entityId: purchaseOrder.id,
      changes: { poNumber: purchaseOrder.poNumber, items: items.length, status: purchaseOrder.status },
      req,
    });

    res.json({
      success: true,
      data: purchaseOrder,
    });
  } catch (error) {
    if (error instanceof POValidationError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
};

export const getNextPONumber = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const nextNumber = await peekNextNumber('PO');

    res.json({
      success: true,
      data: {
        nextPONumber: nextNumber,
      },
    });
  } catch (error) {
    next(error);
  }
};
