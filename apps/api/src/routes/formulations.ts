import { Router } from 'express';
import { z } from 'zod';
import {
  getFormulations,
  createFormulation,
  getFormulation,
  updateFormulation,
  deleteFormulation,
  addFormulationIngredient,
  updateFormulationIngredient,
  removeFormulationIngredient,
  checkFormulationStock,
} from '../controllers/formulations.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';

const router: ReturnType<typeof Router> = Router();

// Validation schemas
const createFormulationSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    code: z.string().optional(),
    category: z.string().optional(),
    description: z.string().optional(),
    status: z.enum(['DRAFT', 'APPROVED', 'RETIRED']).optional(),
    version: z.number().int().positive().optional(),
    totalWeight: z.number().optional(),
    yieldPercentage: z.number().min(0).max(100).optional(),
    minBatchSize: z.number().optional(),
    maxBatchSize: z.number().optional(),
    instructions: z.string().optional(),
    qualityCriteria: z.string().optional(),
  }),
});

const updateFormulationSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').optional(),
    code: z.string().min(1, 'Code is required').optional(),
    category: z.string().optional(),
    description: z.string().optional(),
    status: z.enum(['DRAFT', 'APPROVED', 'RETIRED']).optional(),
    version: z.number().int().positive().optional(),
    totalWeight: z.number().optional(),
    yieldPercentage: z.number().min(0).max(100).optional(),
    minBatchSize: z.number().optional(),
    maxBatchSize: z.number().optional(),
    instructions: z.string().optional(),
    qualityCriteria: z.string().optional(),
  }),
});

const addIngredientSchema = z.object({
  body: z.object({
    rawMaterialId: z.string().min(1, 'Raw material ID is required'),
    quantity: z.number().positive('Quantity must be positive'),
    unit: z.string().min(1, 'Unit is required'),
    percentage: z.number().min(0).max(100).optional(),
    notes: z.string().optional(),
  }),
});

const updateIngredientSchema = z.object({
  body: z.object({
    quantity: z.number().positive('Quantity must be positive').optional(),
    unit: z.string().min(1, 'Unit is required').optional(),
    percentage: z.number().min(0).max(100).optional(),
    notes: z.string().optional(),
  }),
});

const getFormulationsSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    search: z.string().optional(),
    category: z.string().optional(),
    status: z.enum(['DRAFT', 'APPROVED', 'RETIRED']).optional(),
  }),
});

// All routes require authentication
router.use(authenticate);

// ─── Formulation routes ───────────────────────────────────────────────────────

router.get(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS),
  validate(getFormulationsSchema),
  getFormulations
);

router.post(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION),
  validate(createFormulationSchema),
  createFormulation
);

router.get(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS),
  getFormulation
);

router.put(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION),
  validate(updateFormulationSchema),
  updateFormulation
);

router.delete(
  '/:id',
  requireRole(UserRole.ADMIN),
  deleteFormulation
);

// ─── Formulation ingredient routes ───────────────────────────────────────────

router.post(
  '/:id/ingredients',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION),
  validate(addIngredientSchema),
  addFormulationIngredient
);

router.put(
  '/:id/ingredients/:ingId',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION),
  validate(updateIngredientSchema),
  updateFormulationIngredient
);

router.delete(
  '/:id/ingredients/:ingId',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION),
  removeFormulationIngredient
);

// ─── Formulation utilities ────────────────────────────────────────────────────

router.get(
  '/:id/stock-check',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS),
  checkFormulationStock
);

export default router;