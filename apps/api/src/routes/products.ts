import { Router } from 'express';
import { z } from 'zod';
import {
  getProducts,
  createProduct,
  getProduct,
  updateProduct,
  deleteProduct,
  activateProduct,
  permanentDeleteProduct,
  getProductBrands,
} from '../controllers/products.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';

const router: ReturnType<typeof Router> = Router();

const getProductsSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    search: z.string().optional(),
    dosageForm: z.string().optional(),
    therapeuticCategory: z.string().optional(),
    brandName: z.string().optional(),
    customerId: z.string().optional(),
    isActive: z.enum(['true', 'false', '']).optional(),
    sort: z.string().optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
  }),
});

const dosageFormValues = [
  'TABLET',
  'CAPSULE',
  'SOFTGEL',
  'SYRUP',
  'DROPS',
  'POWDER',
  'EFFERVESCENT',
  'GUMMY',
  'PROTEIN_SUPPLEMENT',
  'OTHER',
] as const;

const createProductSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    code: z.string().optional(),
    brandName: z.string().optional(),
    therapeuticCategory: z.string().optional(),
    dosageForm: z.enum(dosageFormValues),
    description: z.string().optional(),
    hsnCode: z.string().optional(),
    defaultGstRate: z.number().min(0).max(100).optional(),
    sellingPrice: z.number().min(0).optional(),
    unit: z.string().optional(),
    packSize: z.string().optional(),
    shelfLife: z.number().int().positive().optional(),
    storageConditions: z.string().optional(),
    fssaiApprovalNo: z.string().optional(),
    formulationId: z.string().optional(),
    customerId: z.string().optional(),
    msdsUrl: z.string().url().optional().or(z.literal('')),
    coaRequired: z.boolean().optional(),
    minStockLevel: z.number().min(0).optional(),
    maxStockLevel: z.number().min(0).optional(),
  }),
});

const updateProductSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
    code: z.string().min(1).optional(),
    brandName: z.string().optional(),
    therapeuticCategory: z.string().optional(),
    dosageForm: z.enum(dosageFormValues).optional(),
    description: z.string().optional(),
    hsnCode: z.string().optional(),
    defaultGstRate: z.number().min(0).max(100).optional(),
    sellingPrice: z.number().min(0).optional(),
    unit: z.string().optional(),
    packSize: z.string().optional(),
    shelfLife: z.number().int().positive().optional(),
    storageConditions: z.string().optional(),
    fssaiApprovalNo: z.string().optional(),
    formulationId: z.string().optional().nullable(),
    customerId: z.string().optional().nullable(),
    msdsUrl: z.string().url().optional().or(z.literal('')).nullable(),
    coaRequired: z.boolean().optional(),
    minStockLevel: z.number().min(0).optional().nullable(),
    maxStockLevel: z.number().min(0).optional().nullable(),
    isActive: z.boolean().optional(),
  }),
});

router.use(authenticate);

router.get('/', validate(getProductsSchema), getProducts);
router.get('/brands', getProductBrands);
router.get('/:id', getProduct);

router.post('/', requireRole(UserRole.ADMIN, UserRole.PRODUCTION), validate(createProductSchema), createProduct);
router.put('/:id', requireRole(UserRole.ADMIN, UserRole.PRODUCTION), validate(updateProductSchema), updateProduct);
router.delete('/:id', requireRole(UserRole.ADMIN), deleteProduct);
router.put('/:id/activate', requireRole(UserRole.ADMIN), activateProduct);
router.delete('/:id/permanent', requireRole(UserRole.ADMIN), permanentDeleteProduct);

export default router;
