import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma, EquipmentStatus, EquipmentType, QualificationStatus } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { getNextSimpleNumber } from '../utils/number-generator';
import { parsePagination } from '../utils/pagination';

const VALID_STATUSES = new Set<string>([
  'OPERATIONAL', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE', 'DECOMMISSIONED',
]);
const VALID_TYPES = new Set<string>([
  'TABLET_PRESS', 'CAPSULE_FILLING', 'COATING_MACHINE', 'GRANULATOR',
  'BLENDER', 'SOFTGEL_MACHINE', 'LIQUID_FILLING', 'STRIP_PACKING',
  'BLISTER_PACKING', 'ANALYTICAL_BALANCE', 'PH_METER', 'HPLC', 'OTHER',
]);
const SORTABLE_FIELDS: Record<string, string> = {
  name: 'name',
  code: 'code',
  createdAt: 'createdAt',
  status: 'status',
  type: 'type',
};

// ============================================
// GET /api/equipment
// ============================================
export const getEquipment = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { search = '', status = '', type = '', isActive = '', sort = '', sortDir = '' } = req.query;
    const { page, take, skip } = parsePagination(req.query);

    // B1: Validate enum filter values before passing to Prisma
    if (status && !VALID_STATUSES.has(status as string)) {
      res.status(400).json({ success: false, error: `Invalid status filter: ${status}` });
      return;
    }
    if (type && !VALID_TYPES.has(type as string)) {
      res.status(400).json({ success: false, error: `Invalid type filter: ${type}` });
      return;
    }

    const where: Prisma.EquipmentWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { code: { contains: search as string, mode: 'insensitive' } },
        { location: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status as EquipmentStatus;
    }

    if (type) {
      where.type = type as EquipmentType;
    }

    // B2: Default to active-only when isActive param is absent
    if (isActive !== '') {
      where.isActive = isActive === 'true';
    } else {
      where.isActive = true;
    }

    // B3: Honour sort + sortDir from the frontend
    const sortField = SORTABLE_FIELDS[sort as string] ?? 'createdAt';
    const sortOrder: Prisma.SortOrder =
      (sortDir as string)?.toLowerCase() === 'asc' ? 'asc' : 'desc';
    const orderBy: Prisma.EquipmentOrderByWithRelationInput = { [sortField]: sortOrder };

    const [equipment, total] = await Promise.all([
      prisma.equipment.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          _count: { select: { batches: true } },
        },
      }),
      prisma.equipment.count({ where }),
    ]);

    res.json({
      success: true,
      data: equipment,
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
// POST /api/equipment
// ============================================
export const createEquipment = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      name,
      code,
      type,
      capacity,
      unit,
      location,
      status,
      qualificationStatus,
      lastCalibratedAt,
      nextCalibrationDue,
      lastMaintenanceAt,
      nextMaintenanceDue,
      notes,
    } = req.body;

    const equipmentCode = code || (await getNextSimpleNumber('EQP'));

    const equipment = await prisma.equipment.create({
      data: {
        name,
        code: equipmentCode,
        type,
        capacity: capacity ?? null,
        unit: unit ?? null,
        location: location ?? null,
        status: status ?? EquipmentStatus.OPERATIONAL,
        qualificationStatus: qualificationStatus ?? QualificationStatus.NOT_QUALIFIED,
        lastCalibratedAt: lastCalibratedAt ? new Date(lastCalibratedAt) : null,
        nextCalibrationDue: nextCalibrationDue ? new Date(nextCalibrationDue) : null,
        lastMaintenanceAt: lastMaintenanceAt ? new Date(lastMaintenanceAt) : null,
        nextMaintenanceDue: nextMaintenanceDue ? new Date(nextMaintenanceDue) : null,
        notes: notes ?? null,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Equipment',
      entityId: equipment.id,
      changes: { name, code: equipmentCode, type },
      req,
    });

    res.status(201).json({
      success: true,
      data: equipment,
      message: 'Equipment created successfully',
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      res.status(409).json({ success: false, error: 'Equipment code already exists' });
      return;
    }
    next(error);
  }
};

// ============================================
// GET /api/equipment/:id
// ============================================
export const getEquipmentById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params['id'] as string;

    const equipment = await prisma.equipment.findUnique({
      where: { id },
      include: {
        _count: { select: { batches: true } },
      },
    });

    if (!equipment) {
      res.status(404).json({ success: false, error: 'Equipment not found' });
      return;
    }

    res.json({ success: true, data: equipment });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/equipment/:id
// ============================================
export const updateEquipment = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params['id'] as string;

    const existing = await prisma.equipment.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Equipment not found' });
      return;
    }

    const updateData: Prisma.EquipmentUpdateInput = {};
    const fields = [
      'name', 'code', 'type', 'capacity', 'unit', 'location',
      'notes', 'isActive',
    ] as const;

    for (const field of fields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        (updateData as Record<string, unknown>)[field] = req.body[field];
      }
    }

    const dateFields = [
      'lastCalibratedAt', 'nextCalibrationDue',
      'lastMaintenanceAt', 'nextMaintenanceDue',
    ] as const;

    for (const field of dateFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        (updateData as Record<string, unknown>)[field] = req.body[field]
          ? new Date(req.body[field] as string)
          : null;
      }
    }

    if (req.body.status !== undefined) {
      updateData.status = req.body.status as EquipmentStatus;
    }
    if (req.body.qualificationStatus !== undefined) {
      updateData.qualificationStatus = req.body.qualificationStatus as QualificationStatus;
    }

    const updated = await prisma.equipment.update({ where: { id }, data: updateData });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Equipment',
      entityId: id,
      changes: req.body,
      req,
    });

    res.json({ success: true, data: updated, message: 'Equipment updated successfully' });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      res.status(409).json({ success: false, error: 'Equipment code already exists' });
      return;
    }
    next(error);
  }
};

// ============================================
// DELETE /api/equipment/:id
// ============================================
export const deleteEquipment = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params['id'] as string;

    const existing = await prisma.equipment.findUnique({
      where: { id },
      include: { _count: { select: { batches: true } } },
    });

    if (!existing) {
      res.status(404).json({ success: false, error: 'Equipment not found' });
      return;
    }

    if (existing._count.batches > 0) {
      res.status(409).json({
        success: false,
        error: `Cannot delete equipment linked to ${existing._count.batches} batch record(s). Decommission it instead.`,
      });
      return;
    }

    await prisma.equipment.delete({ where: { id } });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Equipment',
      entityId: id,
      changes: { name: existing.name, code: existing.code },
      req,
    });

    res.json({ success: true, message: 'Equipment deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/equipment/:id/batches
// ============================================
export const getEquipmentBatches = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    const { page, take, skip } = parsePagination(req.query);

    const equipment = await prisma.equipment.findUnique({ where: { id }, select: { id: true } });
    if (!equipment) {
      res.status(404).json({ success: false, error: 'Equipment not found' });
      return;
    }

    const [batches, total] = await Promise.all([
      prisma.batchRecord.findMany({
        where: { equipmentId: id },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          batchNumber: true,
          status: true,
          plannedQty: true,
          actualQty: true,
          createdAt: true,
          formulation: { select: { id: true, name: true, code: true } },
        },
      }),
      prisma.batchRecord.count({ where: { equipmentId: id } }),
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

// ============================================
// PATCH /api/equipment/:id/status
// ============================================
export const updateEquipmentStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    const { status } = req.body as { status: EquipmentStatus };

    const existing = await prisma.equipment.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Equipment not found' });
      return;
    }

    const updated = await prisma.equipment.update({
      where: { id },
      data: { status },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'STATUS_CHANGE',
      entity: 'Equipment',
      entityId: id,
      changes: { from: existing.status, to: status },
      req,
    });

    res.json({ success: true, data: updated, message: 'Equipment status updated' });
  } catch (error) {
    // B4: removed duplicate logger.error — global error handler logs this
    next(error);
  }
};
