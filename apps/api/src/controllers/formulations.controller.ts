import { Response, NextFunction } from 'express';
import { Prisma, FormulationStatus } from '@repo/database';
import { AuthRequest } from '../middleware/auth';
import { prisma } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { getNextNumber } from '../utils/number-generator';
import { parsePagination } from '../utils/pagination';

const isUniqueConstraintError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') {
    return false;
  }

  return (error as { code?: string }).code === 'P2002';
};

export const getFormulations = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { search = '', category = '', status = '' } = req.query;
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.FormulationWhereInput = { isActive: true };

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

    if (status) {
      where.status = status as Prisma.EnumFormulationStatusFilter;
    }

    const [formulations, total] = await Promise.all([
      prisma.formulation.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              ingredients: true,
              batchRecords: true,
            },
          },
        },
      }),
      prisma.formulation.count({ where }),
    ]);

    res.json({
      success: true,
      data: formulations,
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

export const createFormulation = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      name,
      code: manualCode,
      category,
      description,
      status,
      version,
      totalWeight,
      yieldPercentage,
      minBatchSize,
      maxBatchSize,
      instructions,
      qualityCriteria,
    } = req.body;

    const code = manualCode || await getNextNumber('FM');

    const existingByCode = await prisma.formulation.findUnique({
      where: { code },
      select: { id: true },
    });

    if (existingByCode) {
      res.status(409).json({
        success: false,
        error: `Formulation code '${code}' already exists. Please use a unique code.`,
      });
      return;
    }

    let formulation;
    try {
      formulation = await prisma.formulation.create({
        data: {
          name,
          code,
          category: category || undefined,
          description: description || undefined,
          status: (status as FormulationStatus) || FormulationStatus.DRAFT,
          version: version ?? 1,
          totalWeight: totalWeight ? parseFloat(totalWeight) : undefined,
          yieldPercentage: yieldPercentage ? parseFloat(yieldPercentage) : 95,
          minBatchSize: minBatchSize ? parseFloat(minBatchSize) : undefined,
          maxBatchSize: maxBatchSize ? parseFloat(maxBatchSize) : undefined,
          instructions: instructions || undefined,
          qualityCriteria: qualityCriteria || undefined,
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        res.status(409).json({
          success: false,
          error: `Formulation code '${code}' already exists. Please use a unique code.`,
        });
        return;
      }
      throw error;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Formulation',
      entityId: formulation.id,
      changes: { name: formulation.name, code: formulation.code, status: formulation.status },
      req,
    });

    res.status(201).json({
      success: true,
      data: formulation,
      message: 'Formulation created successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getFormulation = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid formulation id' });
      return;
    }

    const formulation = await prisma.formulation.findUnique({
      where: { id },
      include: {
        ingredients: {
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
          orderBy: { createdAt: 'asc' },
        },
        batchRecords: {
          select: {
            id: true,
            batchNumber: true,
            status: true,
            plannedQty: true,
            actualQty: true,
            startDate: true,
            endDate: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!formulation) {
      res.status(404).json({
        success: false,
        error: 'Formulation not found',
      });
      return;
    }

    res.json({
      success: true,
      data: formulation,
    });
  } catch (error) {
    next(error);
  }
};

export const updateFormulation = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid formulation id' });
      return;
    }

    const existing = await prisma.formulation.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      res.status(404).json({ success: false, error: 'Formulation not found' });
      return;
    }

    const allowedFields = [
      'name', 'code', 'category', 'description', 'status', 'version',
      'totalWeight', 'yieldPercentage', 'minBatchSize', 'maxBatchSize',
      'instructions', 'qualityCriteria',
    ];

    const numericFields = new Set(['version', 'totalWeight', 'yieldPercentage', 'minBatchSize', 'maxBatchSize']);
    const intFields = new Set(['version']);

    const updateData: Prisma.FormulationUpdateInput = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        let value = req.body[field];
        if (numericFields.has(field) && value !== undefined && value !== null) {
          value = intFields.has(field) ? parseInt(value, 10) : parseFloat(value);
        }
        (updateData as Record<string, unknown>)[field] = value;
      }
    }

    if (Object.prototype.hasOwnProperty.call(updateData, 'code') && typeof updateData.code === 'string') {
      const existingByCode = await prisma.formulation.findUnique({
        where: { code: updateData.code },
        select: { id: true },
      });

      if (existingByCode && existingByCode.id !== id) {
        res.status(409).json({
          success: false,
          error: `Formulation code '${updateData.code}' already exists. Please use a unique code.`,
        });
        return;
      }
    }

    let formulation;
    try {
      formulation = await prisma.formulation.update({
        where: { id },
        data: updateData,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        res.status(409).json({
          success: false,
          error: `Formulation code '${updateData.code}' already exists. Please use a unique code.`,
        });
        return;
      }
      throw error;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Formulation',
      entityId: id,
      changes: updateData,
      req,
    });

    res.json({
      success: true,
      data: formulation,
      message: 'Formulation updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const deleteFormulation = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid formulation id' });
      return;
    }

    const existing = await prisma.formulation.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      res.status(404).json({ success: false, error: 'Formulation not found' });
      return;
    }

    await prisma.formulation.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Formulation',
      entityId: id,
      req,
    });

    res.json({
      success: true,
      message: 'Formulation deactivated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const addFormulationIngredient = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const formulationId = typeof req.params.id === 'string' ? req.params.id : '';
    if (!formulationId) {
      res.status(400).json({ success: false, error: 'Invalid formulation id' });
      return;
    }

    const {
      rawMaterialId,
      quantity,
      unit,
      percentage,
      notes,
    } = req.body;

    // Verify formulation exists
    const formulation = await prisma.formulation.findUnique({
      where: { id: formulationId },
    });

    if (!formulation) {
      res.status(404).json({
        success: false,
        error: 'Formulation not found',
      });
      return;
    }

    // Verify raw material exists
    const rawMaterial = await prisma.rawMaterial.findUnique({
      where: { id: rawMaterialId },
    });

    if (!rawMaterial) {
      res.status(404).json({
        success: false,
        error: 'Raw material not found',
      });
      return;
    }

    const duplicate = await prisma.formulationIngredient.findFirst({
      where: { formulationId, rawMaterialId },
      select: { id: true },
    });

    if (duplicate) {
      res.status(409).json({
        success: false,
        error: 'This raw material is already an ingredient in the formulation.',
      });
      return;
    }

    const ingredient = await prisma.formulationIngredient.create({
      data: {
        formulationId,
        rawMaterialId,
        quantity: parseFloat(quantity),
        unit,
        percentage: percentage !== undefined ? parseFloat(percentage) : undefined,
        notes: notes || undefined,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'FormulationIngredient',
      entityId: ingredient.id,
      changes: { formulationId, rawMaterialId, quantity: ingredient.quantity, unit: ingredient.unit },
      req,
    });

    res.status(201).json({
      success: true,
      data: ingredient,
      message: 'Ingredient added to formulation successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const updateFormulationIngredient = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const formulationId = typeof req.params.id === 'string' ? req.params.id : '';
    const ingredientId = typeof req.params.ingId === 'string' ? req.params.ingId : '';

    if (!formulationId) {
      res.status(400).json({ success: false, error: 'Invalid formulation id' });
      return;
    }

    if (!ingredientId) {
      res.status(400).json({ success: false, error: 'Invalid ingredient id' });
      return;
    }

    const {
      quantity,
      unit,
      percentage,
      notes,
    } = req.body;

    const ingredient = await prisma.formulationIngredient.update({
      where: { id: ingredientId, formulationId },
      data: {
        quantity: quantity !== undefined ? quantity : undefined,
        unit: unit || undefined,
        percentage: percentage !== undefined ? percentage : undefined,
        notes: notes !== undefined ? notes : undefined,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'FormulationIngredient',
      entityId: ingredientId,
      changes: { formulationId, quantity, unit, percentage },
      req,
    });

    res.json({
      success: true,
      data: ingredient,
      message: 'Formulation ingredient updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const removeFormulationIngredient = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const formulationId = typeof req.params.id === 'string' ? req.params.id : '';
    const ingredientId = typeof req.params.ingId === 'string' ? req.params.ingId : '';

    if (!formulationId) {
      res.status(400).json({ success: false, error: 'Invalid formulation id' });
      return;
    }

    if (!ingredientId) {
      res.status(400).json({ success: false, error: 'Invalid ingredient id' });
      return;
    }

    await prisma.formulationIngredient.delete({
      where: { id: ingredientId, formulationId },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'FormulationIngredient',
      entityId: ingredientId,
      changes: { formulationId },
      req,
    });

    res.json({
      success: true,
      message: 'Formulation ingredient removed successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const checkFormulationStock = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid formulation id' });
      return;
    }

    const rawTarget = req.query.targetBatchSize;
    const targetBatchSize = rawTarget ? parseFloat(rawTarget as string) : undefined;

    const formulation = await prisma.formulation.findUnique({
      where: { id },
      include: {
        ingredients: {
          include: {
            rawMaterial: {
              select: {
                id: true,
                name: true,
                currentStock: true,
                unit: true,
              },
            },
          },
        },
      },
    });

    if (!formulation) {
      res.status(404).json({
        success: false,
        error: 'Formulation not found',
      });
      return;
    }

    const totalWeight = formulation.totalWeight ?? 0;
    const scaleFactor = totalWeight > 0 && targetBatchSize && targetBatchSize > 0
      ? targetBatchSize / totalWeight
      : 1;

    const stockCheck = {
      formulationId: formulation.id,
      formulationName: formulation.name,
      targetBatchSize: targetBatchSize ?? null,
      canProduce: true,
      maxProducible: 0,
      missingIngredients: [] as Array<{
        rawMaterialId: string;
        rawMaterialName: string;
        requiredQuantity: number;
        availableQuantity: number;
        shortage: number;
        maxProducible: number;
        unit: string;
      }>,
      ingredients: [] as Array<{
        rawMaterialId: string;
        rawMaterialName: string;
        requiredQuantity: number;
        availableQuantity: number;
        unit: string;
        percentage: number | null;
        canUse: boolean;
        maxProducible: number;
      }>,
    };

    let globalMaxProducible = Infinity;

    for (const ingredient of formulation.ingredients) {
      const baseQty = ingredient.quantity;
      const availableQty = ingredient.rawMaterial.currentStock;
      const requiredQty = baseQty * scaleFactor;

      const canUse = availableQty >= requiredQty;

      // Max producible units (of totalWeight each) with current stock for this ingredient
      const ingredientMaxProducible = baseQty > 0 && totalWeight > 0
        ? Math.floor((availableQty * totalWeight) / baseQty)
        : 0;

      if (ingredientMaxProducible < globalMaxProducible) {
        globalMaxProducible = ingredientMaxProducible;
      }

      stockCheck.ingredients.push({
        rawMaterialId: ingredient.rawMaterial.id,
        rawMaterialName: ingredient.rawMaterial.name,
        requiredQuantity: requiredQty,
        availableQuantity: availableQty,
        unit: ingredient.unit,
        percentage: ingredient.percentage,
        canUse,
        maxProducible: ingredientMaxProducible,
      });

      if (!canUse) {
        stockCheck.canProduce = false;
        stockCheck.missingIngredients.push({
          rawMaterialId: ingredient.rawMaterial.id,
          rawMaterialName: ingredient.rawMaterial.name,
          requiredQuantity: requiredQty,
          availableQuantity: availableQty,
          shortage: Math.max(0, requiredQty - availableQty),
          maxProducible: ingredientMaxProducible,
          unit: ingredient.unit,
        });
      }
    }

    stockCheck.maxProducible = globalMaxProducible === Infinity ? 0 : globalMaxProducible;

    res.json({
      success: true,
      data: stockCheck,
    });
  } catch (error) {
    next(error);
  }
};

