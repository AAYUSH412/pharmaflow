import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { getNextNumber, peekNextNumber } from '../utils/number-generator';
import { parsePagination } from '../utils/pagination';

class BatchValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BatchValidationError';
  }
}

const MASS_CONVERSIONS: Record<string, Record<string, number>> = {
  KG: { G: 1000,     MG: 1_000_000 },
  G:  { KG: 0.001,    MG: 1000 },
  MG: { KG: 0.000001, G: 0.001 },
};

const VOLUME_CONVERSIONS: Record<string, Record<string, number>> = {
  L:  { ML: 1000 },
  ML: { L: 0.001 },
};

function convertUnit(value: number, fromUnit: string, toUnit: string): number {
  if (fromUnit === toUnit) return value;

  const fu = fromUnit.toUpperCase();
  const tu = toUnit.toUpperCase();
  if (fu === tu) return value;

  const massFactor = MASS_CONVERSIONS[fu]?.[tu];
  if (massFactor !== undefined) return value * massFactor;

  const volumeFactor = VOLUME_CONVERSIONS[fu]?.[tu];
  if (volumeFactor !== undefined) return value * volumeFactor;

  throw new BatchValidationError(
    `Cannot convert from '${fromUnit}' to '${toUnit}'. Supported conversions: kg/g/mg (mass) and L/mL (volume).`
  );
}

// Issue #12: Valid status transitions — terminal states (COMPLETED, REJECTED, CANCELLED) block all moves
const VALID_TRANSITIONS: Record<string, string[]> = {
  PLANNED:     ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['QC_PENDING', 'CANCELLED'],
  QC_PENDING:  ['IN_PROGRESS', 'QC_APPROVED', 'CANCELLED'],
  QC_APPROVED: ['COMPLETED', 'IN_PROGRESS'],
  COMPLETED:   [],
  REJECTED:    [],
  CANCELLED:   [],
};

export const getBatches = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { search = '', status = '', formulationId = '' } = req.query;
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.BatchRecordWhereInput = {};

    if (search) {
      where.OR = [
        { batchNumber: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status as Prisma.EnumBatchStatusFilter;
    }

    if (formulationId) {
      where.formulationId = formulationId as string;
    }

    const [batches, total] = await Promise.all([
      prisma.batchRecord.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          formulation: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          _count: {
            select: {
              ingredients: true,
              documents: true,
              packagingApprovals: true,
            },
          },
        },
      }),
      prisma.batchRecord.count({ where }),
    ]);

    res.json({
      success: true,
      data: batches,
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

export const createBatch = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      formulationId,
      plannedQty,
      notes,
      equipmentId,
    } = req.body;

    // Verify formulation exists and is active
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

    if (!formulation.isActive) {
      res.status(400).json({
        success: false,
        error: 'Cannot create batch from inactive formulation',
      });
      return;
    }

    if (!formulation.totalWeight) {
      res.status(400).json({
        success: false,
        error: 'Formulation totalWeight is required',
      });
      return;
    }

    // Check stock availability before creating batch
    const ingredients = await prisma.formulationIngredient.findMany({
      where: { formulationId },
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
    });

    const insufficientStock = ingredients.some(ing => {
      const requiredQty = ing.quantity * (plannedQty / (formulation.totalWeight as number));

      let requiredQtyInMaterialUnit = requiredQty;
      if (ing.unit !== ing.rawMaterial.unit) {
        requiredQtyInMaterialUnit = convertUnit(requiredQty, ing.unit, ing.rawMaterial.unit);
      }

      return ing.rawMaterial.currentStock < requiredQtyInMaterialUnit;
    });

    if (insufficientStock) {
      res.status(400).json({
        success: false,
        error: 'Insufficient stock for one or more ingredients. Please check stock levels.',
      });
      return;
    }

    // Issue #8: use getNextNumber utility — financial-year-aware, no race condition
    const batchNumber = await getNextNumber('B', new Date());

    const batch = await prisma.batchRecord.create({
      data: {
        batchNumber,
        formulationId,
        plannedQty,
        status: 'PLANNED',
        producedBy: req.user?.id,
        notes: notes || undefined,
        equipmentId: equipmentId ?? null,
        ingredients: {
          create: ingredients.map((ing) => {
            const scaledQty = ing.quantity * (plannedQty / (formulation.totalWeight as number));
            let plannedQtyInMaterialUnit = scaledQty;
            if (ing.unit !== ing.rawMaterial.unit) {
              plannedQtyInMaterialUnit = convertUnit(scaledQty, ing.unit, ing.rawMaterial.unit);
            }
            return {
              rawMaterialId: ing.rawMaterialId,
              plannedQty: plannedQtyInMaterialUnit,
              unit: ing.rawMaterial.unit,
            };
          }),
        },
      },
    });

    // Issue #2: audit log
    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'BatchRecord',
      entityId: batch.id,
      changes: { batchNumber, formulationId, plannedQty },
      req,
    });

    res.status(201).json({
      success: true,
      data: batch,
      message: 'Batch created successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getBatch = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid batch id' });
      return;
    }

    const batch = await prisma.batchRecord.findUnique({
      where: { id },
      include: {
        formulation: {
          include: {
            ingredients: {
              include: {
                rawMaterial: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    unit: true,
                    currentStock: true,
                  },
                },
              },
            },
          },
        },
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
        documents: {
          orderBy: { createdAt: 'desc' },
        },
        packagingApprovals: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!batch) {
      res.status(404).json({
        success: false,
        error: 'Batch not found',
      });
      return;
    }

    res.json({
      success: true,
      data: batch,
    });
  } catch (error) {
    next(error);
  }
};

export const updateBatch = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid batch id' });
      return;
    }

    // Issue #9: existence check before update
    const existing = await prisma.batchRecord.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Batch not found' });
      return;
    }

    if (['COMPLETED', 'REJECTED', 'CANCELLED'].includes(existing.status)) {
      res.status(409).json({
        success: false,
        error: `Batch is ${existing.status.toLowerCase()} and cannot be edited.`,
      });
      return;
    }

    // Issue #7: allowedFields excludes status/qcStatus/qcNotes/producedBy/approvedBy
    //           — those fields are only writable through their dedicated endpoints
    // Issue #4: updateData typed as Prisma.BatchRecordUpdateInput — no more `any`
    const allowedFields = ['plannedQty', 'actualQty', 'notes', 'startDate', 'endDate', 'equipmentId'];
    const updateData: Prisma.BatchRecordUpdateInput = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        (updateData as Record<string, unknown>)[field] = req.body[field];
      }
    }

    const batch = await prisma.batchRecord.update({
      where: { id },
      data: updateData,
    });

    // Issue #2: audit log
    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'BatchRecord',
      entityId: id,
      changes: updateData,
      req,
    });

    res.json({
      success: true,
      data: batch,
      message: 'Batch updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const updateBatchStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid batch id' });
      return;
    }

    const { status } = req.body;

    // Issue #10: existence check before update
    const existing = await prisma.batchRecord.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Batch not found' });
      return;
    }

    // Issue #12: state transition validation
    const allowed = VALID_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(status)) {
      res.status(400).json({
        success: false,
        error: `Cannot transition from ${existing.status} to ${status}. Allowed: [${allowed.join(', ') || 'none — terminal state'}]`,
      });
      return;
    }

    // Issue #5: typed status — no more `status as any`
    const batch = await prisma.batchRecord.update({
      where: { id },
      data: { status: status as Prisma.BatchRecordUpdateInput['status'] },
    });

    // Issue #2: audit log
    await createAuditLog({
      userId: req.user!.id,
      action: 'STATUS_CHANGE',
      entity: 'BatchRecord',
      entityId: id,
      changes: { from: existing.status, to: status },
      req,
    });

    res.json({
      success: true,
      data: batch,
      message: 'Batch status updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const updateQCStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid batch id' });
      return;
    }

    const { qcStatus, qcNotes, approvedBy } = req.body;

    // Issue #11: existence check before update
    const existing = await prisma.batchRecord.findUnique({
      where: { id },
      select: { id: true, status: true, qcStatus: true },
    });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Batch not found' });
      return;
    }

    if (existing.status !== 'QC_PENDING') {
      res.status(400).json({
        success: false,
        error: `QC status can only be updated when batch is in QC_PENDING state. Current state: ${existing.status}`,
      });
      return;
    }

    // Issue #5: typed update payload — no more `statusUpdate: any` or `qcStatus as any`
    const updatePayload: Prisma.BatchRecordUpdateInput = {
      qcStatus: qcStatus as Prisma.BatchRecordUpdateInput['qcStatus'],
      qcNotes: qcNotes || undefined,
      approvedBy: approvedBy || undefined,
    };

    if (qcStatus === 'PASSED') {
      updatePayload.status = 'QC_APPROVED';
      updatePayload.approvedAt = new Date();
    } else if (qcStatus === 'FAILED') {
      updatePayload.status = 'REJECTED';
    }

    const batch = await prisma.batchRecord.update({
      where: { id },
      data: updatePayload,
    });

    // Issue #2: audit log
    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE_QC_STATUS',
      entity: 'BatchRecord',
      entityId: id,
      changes: { from: existing.qcStatus, to: qcStatus, approvedBy },
      req,
    });

    res.json({
      success: true,
      data: batch,
      message: 'QC status updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const completeBatch = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid batch id' });
      return;
    }

    const completedBatch = await prisma.$transaction(async (tx) => {
      // Re-read batch inside tx with formulation + ingredients
      const batch = await tx.batchRecord.findUnique({
        where: { id },
        include: {
          formulation: {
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
          },
        },
      });

      if (!batch) {
        throw new BatchValidationError('Batch not found');
      }

      if (!(batch.status === 'QC_APPROVED' && batch.qcStatus === 'PASSED')) {
        throw new BatchValidationError(
          `Only batches with status QC_APPROVED and qcStatus PASSED can be completed. Current status: ${batch.status}, QC Status: ${batch.qcStatus}`
        );
      }

      const totalWeight = batch.formulation.totalWeight ?? batch.plannedQty;

      // Optimistic lock: only complete if still QC_APPROVED
      const batchUpdateResult = await tx.batchRecord.updateMany({
        where: { id, status: 'QC_APPROVED' },
        data: {
          status: 'COMPLETED',
          actualQty: batch.plannedQty,
          endDate: new Date(),
        },
      });
      if (batchUpdateResult.count === 0) {
        throw new BatchValidationError('Batch was already completed or modified by another process. Please refresh and try again.');
      }

      // Deduct stock with re-validation and optimistic locking
      await Promise.all(
        batch.formulation.ingredients.map(async (ing) => {
          let deductQty = ing.quantity * (batch.plannedQty / totalWeight);

          if (ing.unit !== ing.rawMaterial.unit) {
            deductQty = convertUnit(deductQty, ing.unit, ing.rawMaterial.unit);
          }

          // Re-read current stock inside tx to validate
          const rawMaterial = await tx.rawMaterial.findUnique({
            where: { id: ing.rawMaterialId },
            select: { currentStock: true },
          });
          if (!rawMaterial) {
            throw new BatchValidationError(`Raw material ${ing.rawMaterial.name} not found`);
          }
          if (rawMaterial.currentStock < deductQty - 0.001) {
            throw new BatchValidationError(
              `Insufficient stock for ${ing.rawMaterial.name}: need ${deductQty.toFixed(2)} ${ing.rawMaterial.unit}, have ${rawMaterial.currentStock.toFixed(2)} ${ing.rawMaterial.unit}`
            );
          }

          // Optimistic lock: only decrement if stock hasn't changed since read
          const updateResult = await tx.rawMaterial.updateMany({
            where: {
              id: ing.rawMaterialId,
              currentStock: { gte: deductQty },
            },
            data: { currentStock: { decrement: deductQty } },
          });
          if (updateResult.count === 0) {
            throw new BatchValidationError(
              `Concurrent stock modification detected for ${ing.rawMaterial.name}. Please refresh and try again.`
            );
          }
        })
      );

      // Create stock movements
      await Promise.all(
        batch.formulation.ingredients.map((ing) => {
          let movementQty = ing.quantity * (batch.plannedQty / totalWeight);
          let movementUnit = ing.unit;

          if (ing.unit !== ing.rawMaterial.unit) {
            movementQty = convertUnit(movementQty, ing.unit, ing.rawMaterial.unit);
            movementUnit = ing.rawMaterial.unit;
          }

          return tx.stockMovement.create({
            data: {
              rawMaterialId: ing.rawMaterialId,
              type: 'OUT_PRODUCTION',
              quantity: movementQty,
              unit: movementUnit,
              reference: batch.batchNumber,
              notes: `Used in batch ${batch.batchNumber}`,
            },
          });
        })
      );

      return batch;
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'COMPLETE',
      entity: 'BatchRecord',
      entityId: id,
      changes: { batchNumber: completedBatch.batchNumber, plannedQty: completedBatch.plannedQty },
      req,
    });

    res.json({
      success: true,
      data: completedBatch,
      message: 'Batch completed successfully',
    });
  } catch (error) {
    if (error instanceof BatchValidationError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
};

// Issue #14: use peekNextNumber so preview does not consume the counter
export const getNextBatchNumber = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const batchNumber = await peekNextNumber('B', new Date());

    res.json({
      success: true,
      data: { batchNumber },
    });
  } catch (error) {
    next(error);
  }
};
