import { Router } from 'express';
import { z } from 'zod';
import {
  getRawMaterials,
  createRawMaterial,
  getRawMaterial,
  updateRawMaterial,
  deleteRawMaterial,
  activateRawMaterial,
  permanentDeleteRawMaterial,
  getLowStockMaterials,
  adjustStock,
  getStockLedger,
  getNextRawMaterialCode,
} from '../controllers/raw-materials.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole, isProduction } from '../middleware/role';
import { validate } from '../middleware/validation';

const router: ReturnType<typeof Router> = Router();

// Validation schemas
const getRawMaterialsSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    search: z.string().optional(),
    category: z.string().optional(),
    isActive: z.enum(['true', 'false']).optional(),
  }),
});

const createRawMaterialSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    code: z.string().optional(),
    category: z.string().optional(),
    unit: z.string().min(1, 'Unit is required'),
    hsnCode: z.string().optional(),
    defaultGstRate: z.number().min(0).max(28).optional(),
    minStockLevel: z.number().optional(),
    maxStockLevel: z.number().optional(),
    currentStock: z.number().default(0),
    unitPrice: z.number().optional(),
    supplierId: z.string().optional(),
    description: z.string().optional(),
    specifications: z.string().optional(),
    storageConditions: z.string().optional(),
    shelfLife: z.number().int().positive().optional(),
    notes: z.string().optional(),
  }),
});

const updateRawMaterialSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').optional(),
    code: z.string().min(1, 'Code is required').optional(),
    category: z.string().optional(),
    unit: z.string().min(1, 'Unit is required').optional(),
    hsnCode: z.string().optional(),
    defaultGstRate: z.number().min(0).max(28).optional(),
    minStockLevel: z.number().optional(),
    maxStockLevel: z.number().optional(),
    currentStock: z.number().optional(),
    unitPrice: z.number().optional(),
    supplierId: z.string().optional(),
    description: z.string().optional(),
    specifications: z.string().optional(),
    storageConditions: z.string().optional(),
    shelfLife: z.number().int().positive().optional(),
    notes: z.string().optional(),
  }),
});

const adjustStockSchema = z.object({
  body: z.object({
    quantity: z.number().positive('Quantity must be positive'),
    type: z.enum([
      'IN_PURCHASE',
      'IN_RETURN',
      'OUT_PRODUCTION',
      'OUT_SALES',
      'OUT_DAMAGE',
      'OUT_ADJUSTMENT',
      'IN_ADJUSTMENT',
    ]),
    reference: z.string().optional(),
    unit: z.string().optional(),
    notes: z.string().optional(),
  }),
});

// All routes require authentication
router.use(authenticate);

// Role for viewing raw material catalog (all authenticated roles)
const canViewMaterials = requireRole(
  UserRole.ADMIN, UserRole.PRODUCTION, UserRole.SALES, UserRole.ACCOUNTS, UserRole.VIEWER
);

// Read routes — static paths MUST come before /:id to avoid Express shadowing them
router.get('/', canViewMaterials, validate(getRawMaterialsSchema), getRawMaterials);

// Stock-sensitive reads — PRODUCTION + ADMIN only (must be before /:id)
router.get('/low-stock', isProduction, getLowStockMaterials);
router.get('/next-code', isProduction, getNextRawMaterialCode);

router.get('/:id', canViewMaterials, getRawMaterial);
router.get('/:id/ledger', isProduction, getStockLedger);

// Mutation routes — PRODUCTION or ADMIN only
router.post('/', isProduction, validate(createRawMaterialSchema), createRawMaterial);
router.put('/:id', isProduction, validate(updateRawMaterialSchema), updateRawMaterial);
router.delete('/:id', isProduction, deleteRawMaterial);
router.put('/:id/activate', isProduction, activateRawMaterial);
router.delete('/:id/permanent', requireRole(UserRole.ADMIN), permanentDeleteRawMaterial);
router.post('/:id/adjust-stock', isProduction, validate(adjustStockSchema), adjustStock);

export default router;