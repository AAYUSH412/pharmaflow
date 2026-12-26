import { Router } from 'express';
import { z } from 'zod';
import {
  getBatches,
  createBatch,
  getBatch,
  updateBatch,
  updateBatchStatus,
  updateQCStatus,
  completeBatch,
  getNextBatchNumber,
} from '../controllers/batches.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';

const router: ReturnType<typeof Router> = Router();

// Validation schemas
const getBatchesSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    search: z.string().optional(),
    status: z.enum(['PLANNED', 'IN_PROGRESS', 'QC_PENDING', 'QC_APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED']).optional(),
    formulationId: z.string().optional(),
  }),
});

const createBatchSchema = z.object({
  body: z.object({
    formulationId: z.string().min(1, 'Formulation ID is required'),
    plannedQty: z.number().positive('Planned quantity must be positive'),
    equipmentId: z.string().optional(),
    notes: z.string().optional(),
  }),
});

const updateBatchSchema = z.object({
  body: z.object({
    plannedQty: z.number().positive('Planned quantity must be positive').optional(),
    actualQty: z.number().optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    equipmentId: z.string().uuid('Invalid equipment ID').optional(),
    notes: z.string().optional(),
  }),
});

const updateBatchStatusSchema = z.object({
  body: z.object({
    status: z.enum([
      'PLANNED',
      'IN_PROGRESS',
      'QC_PENDING',
      'QC_APPROVED',
      'COMPLETED',
      'REJECTED',
      'CANCELLED',
    ]),
  }),
});

const updateQCStatusSchema = z.object({
  body: z.object({
    qcStatus: z.enum(['PENDING', 'IN_PROGRESS', 'PASSED', 'FAILED']),
    qcNotes: z.string().optional(),
    approvedBy: z.string().optional(),
  }),
});

// All routes require authentication
router.use(authenticate);

// ─── Batch routes ─────────────────────────────────────────────────────────────

router.get(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS),
  validate(getBatchesSchema),
  getBatches
);

router.post(
  '/',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION),
  validate(createBatchSchema),
  createBatch
);

router.get(
  '/next-number',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION),
  getNextBatchNumber
);

router.get(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS),
  getBatch
);

router.put(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION),
  validate(updateBatchSchema),
  updateBatch
);

router.patch(
  '/:id/status',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION),
  validate(updateBatchStatusSchema),
  updateBatchStatus
);

router.patch(
  '/:id/qc-status',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION),
  validate(updateQCStatusSchema),
  updateQCStatus
);

router.post(
  '/:id/complete',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION),
  completeBatch
);

export default router;
