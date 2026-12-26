import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth';
import { isAdmin, isProduction } from '../middleware/role';
import { validate } from '../middleware/validation';
import {
  getEquipment,
  createEquipment,
  getEquipmentById,
  updateEquipment,
  deleteEquipment,
  getEquipmentBatches,
  updateEquipmentStatus,
} from '../controllers/equipment.controller';

const router: ReturnType<typeof Router> = Router();

const EQUIPMENT_TYPES = [
  'TABLET_PRESS', 'CAPSULE_FILLING', 'COATING_MACHINE', 'GRANULATOR',
  'BLENDER', 'SOFTGEL_MACHINE', 'LIQUID_FILLING', 'STRIP_PACKING',
  'BLISTER_PACKING', 'ANALYTICAL_BALANCE', 'PH_METER', 'HPLC', 'OTHER',
] as const;

const EQUIPMENT_STATUSES = [
  'OPERATIONAL', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE', 'DECOMMISSIONED',
] as const;

const QUALIFICATION_STATUSES = [
  'NOT_QUALIFIED', 'IQ_DONE', 'OQ_DONE', 'PQ_DONE', 'FULLY_QUALIFIED',
] as const;

const createEquipmentSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(120),
    code: z.string().min(2).max(30).optional(),
    type: z.enum(EQUIPMENT_TYPES),
    capacity: z.number().positive().optional(),
    unit: z.string().max(20).optional(),
    location: z.string().max(100).optional(),
    status: z.enum(EQUIPMENT_STATUSES).optional(),
    qualificationStatus: z.enum(QUALIFICATION_STATUSES).optional(),
    lastCalibratedAt: z.string().date().optional().nullable(),
    nextCalibrationDue: z.string().date().optional().nullable(),
    lastMaintenanceAt: z.string().date().optional().nullable(),
    nextMaintenanceDue: z.string().date().optional().nullable(),
    notes: z.string().max(1000).optional(),
  }),
});

const updateEquipmentSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(120).optional(),
    code: z.string().min(2).max(30).optional(),
    type: z.enum(EQUIPMENT_TYPES).optional(),
    capacity: z.number().positive().optional().nullable(),
    unit: z.string().max(20).optional().nullable(),
    location: z.string().max(100).optional().nullable(),
    status: z.enum(EQUIPMENT_STATUSES).optional(),
    qualificationStatus: z.enum(QUALIFICATION_STATUSES).optional(),
    lastCalibratedAt: z.string().date().optional().nullable(),
    nextCalibrationDue: z.string().date().optional().nullable(),
    lastMaintenanceAt: z.string().date().optional().nullable(),
    nextMaintenanceDue: z.string().date().optional().nullable(),
    notes: z.string().max(1000).optional().nullable(),
    isActive: z.boolean().optional(),
  }),
});

const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(EQUIPMENT_STATUSES),
  }),
});

router.use(authenticate);

router.get('/', getEquipment);
router.get('/:id', getEquipmentById);
router.get('/:id/batches', getEquipmentBatches);

router.post('/', isProduction, validate(createEquipmentSchema), createEquipment);
router.put('/:id', isProduction, validate(updateEquipmentSchema), updateEquipment);
router.patch('/:id/status', isProduction, validate(updateStatusSchema), updateEquipmentStatus);
router.delete('/:id', isAdmin, deleteEquipment);

export default router;
