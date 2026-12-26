import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import type { DocumentType } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { parsePagination } from '../utils/pagination';
import { RELATED_LIST_LIMIT } from '../utils/constants';

export const getSuppliers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { search = '', isActive } = req.query;
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.SupplierWhereInput = {};
    if (isActive === 'false') {
      where.isActive = false;
    } else if (isActive !== 'all') {
      where.isActive = true;
    }

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { contactPerson: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } },
        { phone: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              purchaseOrders: true,
              documents: true,
            },
          },
        },
      }),
      prisma.supplier.count({ where }),
    ]);

    res.json({
      success: true,
      data: suppliers,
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

export const createSupplier = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      name,
      contactPerson,
      email,
      phone,
      gstin,
      pan,
      address,
      city,
      state,
      pincode,
      website,
      paymentTerms,
      creditLimit,
      rating,
      notes,
    } = req.body;

    // Check for duplicate GSTIN
    if (gstin) {
      const existing = await prisma.supplier.findFirst({
        where: { gstin, isActive: true },
      });
      if (existing) {
        res.status(409).json({
          success: false,
          error: 'A supplier with this GSTIN already exists',
        });
        return;
      }
    }

    const supplier = await prisma.supplier.create({
      data: {
        name,
        contactPerson,
        email,
        phone,
        gstin,
        pan,
        address,
        city,
        state,
        pincode,
        website,
        paymentTerms: paymentTerms ? parseInt(paymentTerms) : null,
        creditLimit: creditLimit ? parseFloat(creditLimit) : null,
        rating: rating ? parseInt(rating) : null,
        notes,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Supplier',
      entityId: supplier.id,
      after: { name: supplier.name, gstin: supplier.gstin },
      req,
    });

    res.status(201).json({
      success: true,
      data: supplier,
      message: 'Supplier created successfully',
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ success: false, error: 'A supplier with this data already exists' });
      return;
    }
    next(error);
  }
};

export const getSupplier = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid supplier id' });
      return;
    }

    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        purchaseOrders: {
          orderBy: { createdAt: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
        documents: {
          orderBy: { createdAt: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
        _count: {
          select: {
            purchaseOrders: true,
            documents: true,
            payments: true,
          },
        },
      },
    });

    if (!supplier) {
      res.status(404).json({
        success: false,
        error: 'Supplier not found',
      });
      return;
    }

    res.json({
      success: true,
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSupplier = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid supplier id' });
      return;
    }

    // Check for duplicate GSTIN on update (when GSTIN changes OR when reactivating)
    const { gstin: newGstin } = req.body;
    if (newGstin) {
      const existing = await prisma.supplier.findFirst({
        where: { gstin: newGstin, isActive: true, id: { not: id } },
      });
      if (existing) {
        res.status(409).json({
          success: false,
          error: 'A supplier with this GSTIN already exists',
        });
        return;
      }
    }

    // Check for duplicate GSTIN when reactivating an inactive record
    if (req.body.isActive === true && !newGstin) {
      const currentRecord = await prisma.supplier.findUnique({
        where: { id },
        select: { gstin: true },
      });
      if (currentRecord?.gstin) {
        const existing = await prisma.supplier.findFirst({
          where: { gstin: currentRecord.gstin, isActive: true, id: { not: id } },
        });
        if (existing) {
          res.status(409).json({
            success: false,
            error: 'A supplier with this GSTIN already exists',
          });
          return;
        }
      }
    }

    // Whitelist allowed fields to prevent mass assignment
    const allowedFields = [
      'name', 'contactPerson', 'email', 'phone', 'gstin', 'pan',
      'address', 'city', 'state', 'pincode', 'website',
      'paymentTerms', 'creditLimit', 'rating', 'notes', 'isActive'
    ];

    const updateData: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updateData[field] = req.body[field];
      }
    }

    const beforeSupplier = await prisma.supplier.findUnique({
      where: { id },
      select: Object.fromEntries(allowedFields.map((f) => [f, true])) as Record<string, true>,
    });

    const supplier = await prisma.supplier.update({
      where: { id },
      data: updateData as Prisma.SupplierUpdateInput,
    });

    const beforeData: Record<string, unknown> = {};
    for (const field of Object.keys(updateData)) {
      beforeData[field] = (beforeSupplier as any)?.[field] ?? null;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Supplier',
      entityId: id,
      before: beforeData,
      after: updateData,
      req,
    });

    res.json({
      success: true,
      data: supplier,
      message: 'Supplier updated successfully',
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ success: false, error: 'A supplier with this data already exists' });
      return;
    }
    next(error);
  }
};

export const deleteSupplier = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid supplier id' });
      return;
    }

    const existing = await prisma.supplier.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Supplier not found' });
      return;
    }

    await prisma.supplier.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Supplier',
      entityId: id,
      before: { isActive: true },
      after: { isActive: false },
      req,
    });

    res.json({
      success: true,
      message: 'Supplier deactivated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const activateSupplier = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid supplier id' }); return; }

    const existing = await prisma.supplier.findUnique({ where: { id }, select: { id: true, isActive: true } });
    if (!existing) { res.status(404).json({ success: false, error: 'Supplier not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Supplier is already active' }); return; }

    await prisma.supplier.update({ where: { id }, data: { isActive: true } });
    await createAuditLog({ userId: req.user!.id, action: 'UPDATE', entity: 'Supplier', entityId: id, before: { isActive: false }, after: { isActive: true }, req });
    res.json({ success: true, message: 'Supplier activated successfully' });
  } catch (error) { next(error); }
};

export const permanentDeleteSupplier = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid supplier id' }); return; }

    const existing = await prisma.supplier.findUnique({
      where: { id },
      select: { id: true, isActive: true, _count: { select: { purchaseOrders: true, payments: true } } },
    });
    if (!existing) { res.status(404).json({ success: false, error: 'Supplier not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Deactivate the supplier before permanently deleting' }); return; }

    const linked = existing._count.purchaseOrders + existing._count.payments;
    if (linked > 0) {
      res.status(409).json({ success: false, error: `Cannot permanently delete: supplier has ${linked} linked record(s) (purchase orders or payments).` });
      return;
    }

    await prisma.supplier.delete({ where: { id } });
    res.json({ success: true, message: 'Supplier permanently deleted' });
  } catch (error) { next(error); }
};

export const getSupplierPurchaseOrders = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid supplier id' });
      return;
    }
    const { page, take, skip } = parsePagination(req.query);

    const [purchaseOrders, total] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where: { supplierId: id },
        skip,
        take,
        orderBy: { orderDate: 'desc' },
        include: {
          items: {
            select: {
              productName: true,
              quantity: true,
              unit: true,
              unitPrice: true,
            },
          },
        },
      }),
      prisma.purchaseOrder.count({ where: { supplierId: id } }),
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

export const getSupplierDocuments = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid supplier id' });
      return;
    }
    const type = typeof req.query.type === 'string' ? req.query.type : '';
    const { page, take, skip } = parsePagination(req.query);

    // S3: Validate type against DocumentType enum before querying
    const validDocTypes: string[] = [
      'SUPPLIER', 'CUSTOMER', 'COA', 'TEST_REPORT', 'QUOTATION',
      'PURCHASE_ORDER', 'INVOICE', 'PACKING_SLIP', 'CERTIFICATE', 'MSDS', 'OTHER',
    ];
    const safeType = type && validDocTypes.includes(type) ? type as DocumentType : undefined;

    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where: {
          supplierId: id,
          ...(safeType && { type: safeType }),
        },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.document.count({
        where: {
          supplierId: id,
          ...(safeType && { type: safeType }),
        },
      }),
    ]);

    res.json({
      success: true,
      data: documents,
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

export const getSupplierRateHistory = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid supplier id' });
      return;
    }

    const rateHistory = await prisma.purchaseOrderItem.findMany({
      where: {
        purchaseOrder: {
          supplierId: id,
        },
        rawMaterialId: { not: null },
      },
      take: 200,
      include: {
        purchaseOrder: {
          select: {
            orderDate: true,
            status: true,
          },
        },
        rawMaterial: {
          select: {
            name: true,
            code: true,
          },
        },
      },
      orderBy: {
        purchaseOrder: {
          orderDate: 'desc',
        },
      },
    });

    res.json({
      success: true,
      data: rateHistory,
    });
  } catch (error) {
    next(error);
  }
};