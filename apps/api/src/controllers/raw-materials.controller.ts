import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import type { StockMovementType } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { getNextNumber, peekNextNumber } from '../utils/number-generator';
import { parsePagination } from '../utils/pagination';
import { RELATED_LIST_LIMIT } from '../utils/constants';

const normalizeSupplierId = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const isUniqueConstraintError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') {
    return false;
  }

  return (error as { code?: string }).code === 'P2002';
};

export const getRawMaterials = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { search = '', category = '', isActive } = req.query;
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.RawMaterialWhereInput = {};
    if (isActive !== undefined) {
      where.isActive = isActive === 'true';
    } else {
      where.isActive = true;
    }

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { code: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (category) {
      where.category = category as string;
    }

    const [rawMaterials, total] = await Promise.all([
      prisma.rawMaterial.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              stockMovements: true,
              purchaseOrderItems: true,
            },
          },
          supplier: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.rawMaterial.count({ where }),
    ]);

    res.json({
      success: true,
      data: rawMaterials,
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

export const createRawMaterial = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      name,
      code: manualCode,
      category,
      unit,
      minStockLevel,
      maxStockLevel,
      currentStock,
      unitPrice,
      hsnCode,
      defaultGstRate,
      supplierId,
      description,
      specifications,
      storageConditions,
      shelfLife,
    } = req.body;

    // Auto-generate code if not provided
    const code = manualCode || await getNextNumber('RM');

    const normalizedSupplierId = normalizeSupplierId(supplierId);
    if (normalizedSupplierId) {
      const supplier = await prisma.supplier.findUnique({
        where: { id: normalizedSupplierId },
        select: { id: true, isActive: true },
      });

      if (!supplier) {
        res.status(400).json({
          success: false,
          error: 'Invalid supplierId. Supplier does not exist.',
        });
        return;
      }

      if (!supplier.isActive) {
        res.status(400).json({
          success: false,
          error: 'Invalid supplierId. Supplier is inactive.',
        });
        return;
      }
    }

    const existingByCode = await prisma.rawMaterial.findUnique({
      where: { code },
      select: { id: true },
    });

    if (existingByCode) {
      res.status(409).json({
        success: false,
        error: `Raw material code '${code}' already exists. Please use a unique code.`,
      });
      return;
    }

    let rawMaterial;
    try {
      rawMaterial = await prisma.rawMaterial.create({
        data: {
          name,
          code,
          category: category || undefined,
          unit,
          minStockLevel: minStockLevel ?? undefined,
          maxStockLevel: maxStockLevel ?? undefined,
          currentStock: currentStock ?? 0,
          unitPrice: unitPrice ?? undefined,
          hsnCode: hsnCode || undefined,
          defaultGstRate: defaultGstRate ?? undefined,
          supplierId: normalizedSupplierId,
          description: description || undefined,
          specifications: specifications || undefined,
          storageConditions: storageConditions || undefined,
          shelfLife: shelfLife ?? undefined,
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        res.status(409).json({
          success: false,
          error: `Raw material code '${code}' already exists. Please use a unique code.`,
        });
        return;
      }
      throw error;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'RawMaterial',
      entityId: rawMaterial.id,
      changes: { name, code, category, unit },
      req,
    });

    res.status(201).json({
      success: true,
      data: rawMaterial,
      message: 'Raw material created successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getRawMaterial = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid raw material id' });
      return;
    }

    const rawMaterial = await prisma.rawMaterial.findUnique({
      where: { id },
      include: {
        stockMovements: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
        purchaseOrderItems: {
          include: {
            purchaseOrder: {
              select: {
                poNumber: true,
                orderDate: true,
                supplier: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        formulationIngredients: {
          include: {
            formulation: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
        batchIngredients: {
          include: {
            batch: {
              select: {
                id: true,
                batchNumber: true,
                status: true,
              },
            },
          },
        },
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        supplierRateCards: {
          orderBy: { validFrom: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
      },
    });

    if (!rawMaterial) {
      res.status(404).json({
        success: false,
        error: 'Raw material not found',
      });
      return;
    }

    res.json({
      success: true,
      data: rawMaterial,
    });
  } catch (error) {
    next(error);
  }
};

export const updateRawMaterial = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid raw material id' });
      return;
    }

    // Validate supplierId if provided
    if (Object.prototype.hasOwnProperty.call(req.body, 'supplierId')) {
      const normalizedSupplierId = normalizeSupplierId(req.body.supplierId);

      if (normalizedSupplierId) {
        const supplier = await prisma.supplier.findUnique({
          where: { id: normalizedSupplierId },
          select: { id: true, isActive: true },
        });

        if (!supplier) {
          res.status(400).json({
            success: false,
            error: 'Invalid supplierId. Supplier does not exist.',
          });
          return;
        }

        if (!supplier.isActive) {
          res.status(400).json({
            success: false,
            error: 'Invalid supplierId. Supplier is inactive.',
          });
          return;
        }
      }

      req.body.supplierId = normalizedSupplierId;
    }

    // Only allow fields that exist in the RawMaterial model
    const allowedFields = [
      'name', 'code', 'category', 'unit', 'minStockLevel', 'maxStockLevel',
      'currentStock', 'unitPrice', 'hsnCode', 'defaultGstRate', 'supplierId',
      'description', 'specifications', 'storageConditions', 'shelfLife', 'isActive'
    ];

    const updateData: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updateData[field] = req.body[field];
      }
    }

    if (Object.prototype.hasOwnProperty.call(updateData, 'code') && typeof updateData.code === 'string') {
      const existingByCode = await prisma.rawMaterial.findUnique({
        where: { code: updateData.code },
        select: { id: true },
      });

      if (existingByCode && existingByCode.id !== id) {
        res.status(409).json({
          success: false,
          error: `Raw material code '${updateData.code}' already exists. Please use a unique code.`,
        });
        return;
      }
    }

    let rawMaterial;
    try {
      rawMaterial = await prisma.rawMaterial.update({
        where: { id },
        data: updateData as Prisma.RawMaterialUpdateInput,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        res.status(409).json({
          success: false,
          error: `Raw material code '${updateData.code}' already exists. Please use a unique code.`,
        });
        return;
      }
      throw error;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'RawMaterial',
      entityId: id,
      changes: Object.keys(updateData).length > 0 ? updateData : undefined,
      req,
    });

    res.json({
      success: true,
      data: rawMaterial,
      message: 'Raw material updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const deleteRawMaterial = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid raw material id' });
      return;
    }

    const existing = await prisma.rawMaterial.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      res.status(404).json({ success: false, error: 'Raw material not found' });
      return;
    }

    await prisma.rawMaterial.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DEACTIVATE',
      entity: 'RawMaterial',
      entityId: id,
      req,
    });

    res.json({
      success: true,
      message: 'Raw material deactivated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const activateRawMaterial = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid raw material id' }); return; }

    const existing = await prisma.rawMaterial.findUnique({ where: { id }, select: { id: true, isActive: true } });
    if (!existing) { res.status(404).json({ success: false, error: 'Raw material not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Raw material is already active' }); return; }

    await prisma.rawMaterial.update({ where: { id }, data: { isActive: true } });
    await createAuditLog({ userId: req.user!.id, action: 'UPDATE', entity: 'RawMaterial', entityId: id, req });
    res.json({ success: true, message: 'Raw material activated successfully' });
  } catch (error) { next(error); }
};

export const permanentDeleteRawMaterial = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid raw material id' }); return; }

    const existing = await prisma.rawMaterial.findUnique({
      where: { id },
      select: { id: true, isActive: true, _count: { select: { batchIngredients: true, purchaseOrderItems: true, stockMovements: true } } },
    });
    if (!existing) { res.status(404).json({ success: false, error: 'Raw material not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Deactivate the raw material before permanently deleting' }); return; }

    const linked = existing._count.batchIngredients + existing._count.purchaseOrderItems + existing._count.stockMovements;
    if (linked > 0) {
      res.status(409).json({ success: false, error: `Cannot permanently delete: raw material has ${linked} linked record(s) (batches, purchase orders, or stock movements).` });
      return;
    }

    await prisma.rawMaterial.delete({ where: { id } });
    res.json({ success: true, message: 'Raw material permanently deleted' });
  } catch (error) { next(error); }
};

export const getLowStockMaterials = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Prisma's `findMany` doesn't support comparing one column against another.
    // Fetch materials with a minStockLevel set, then filter in-memory.
    const allActive = await prisma.rawMaterial.findMany({
      where: {
        isActive: true,
        minStockLevel: { not: null },
      },
      include: {
        supplier: { select: { id: true, name: true } },
      },
    });

    const lowStockMaterials = allActive
      .filter(m => m.currentStock < (m.minStockLevel as number))
      .sort((a, b) => a.currentStock - b.currentStock);

    res.json({
      success: true,
      data: lowStockMaterials,
    });
  } catch (error) {
    next(error);
  }
};

export const adjustStock = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid raw material id' });
      return;
    }

    const { quantity, type, reference, notes } = req.body;

    if (!quantity || !type) {
      res.status(400).json({
        success: false,
        error: 'Quantity and type are required',
      });
      return;
    }

    // S3: Validate type against StockMovementType enum
    const validStockTypes: string[] = [
      'IN_PURCHASE', 'IN_RETURN', 'OUT_PRODUCTION', 'OUT_SALES',
      'OUT_DAMAGE', 'OUT_ADJUSTMENT', 'IN_ADJUSTMENT',
    ];
    if (!validStockTypes.includes(type)) {
      res.status(400).json({
        success: false,
        error: `Invalid stock movement type. Valid types: ${validStockTypes.join(', ')}`,
      });
      return;
    }

    const isOutbound = type === 'OUT_PRODUCTION' || type === 'OUT_SALES' || type === 'OUT_DAMAGE' || type === 'OUT_ADJUSTMENT';
    const qty = parseFloat(quantity);
    const unit: string = req.body.unit || '';

    // Stock check + update + ledger entry all inside one transaction to prevent TOCTOU
    const [rawMaterial, stockMovement] = await prisma.$transaction(async (tx) => {
      if (isOutbound) {
        const material = await tx.rawMaterial.findUnique({
          where: { id },
          select: { currentStock: true },
        });
        if (!material || material.currentStock < qty) {
          throw Object.assign(new Error('INSUFFICIENT_STOCK'), {
            currentStock: material?.currentStock ?? 0,
            requested: qty,
            unit,
          });
        }
      }

      const updated = await tx.rawMaterial.update({
        where: { id },
        data: {
          currentStock: {
            increment: isOutbound ? -qty : qty,
          },
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          rawMaterialId: id,
          type: type as StockMovementType,
          quantity: qty,
          unit: unit || updated.unit,
          reference: reference || undefined,
          notes: notes || undefined,
        },
      });

      return [updated, movement];
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'STOCK_ADJUST',
      entity: 'RawMaterial',
      entityId: id,
      changes: { quantity, type, reference, notes },
      req,
    });

    res.json({
      success: true,
      data: { rawMaterial, stockMovement },
      message: 'Stock adjusted successfully',
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') {
      const e = error as Error & { currentStock: number; requested: number; unit: string };
      res.status(400).json({
        success: false,
        error: `Insufficient stock. Current stock: ${e.currentStock} ${e.unit || 'units'}. Cannot deduct ${e.requested} units.`,
      });
      return;
    }
    next(error);
  }
};

export const getStockLedger = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid raw material id' });
      return;
    }

    const stockMovements = await prisma.stockMovement.findMany({
      where: { rawMaterialId: id },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        rawMaterial: {
          select: {
            id: true,
            name: true,
            code: true,
            unit: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: stockMovements,
    });
  } catch (error) {
    next(error);
  }
};

export const getNextRawMaterialCode = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const nextCode = await peekNextNumber('RM');
    res.json({
      success: true,
      data: { nextCode },
    });
  } catch (error) {
    next(error);
  }
};