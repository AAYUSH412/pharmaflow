import { Router } from 'express';
import {
  getDocuments,
  uploadDocument,
  getDocument,
  updateDocument,
  deleteDocument,
  getExpiringDocuments,
  upload,
} from '../controllers/documents.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';
import { z } from 'zod';

const router: ReturnType<typeof Router> = Router();

// All routes require authentication
router.use(authenticate);

// Validation schemas
const uploadSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    type: z.enum([
      'SUPPLIER',
      'CUSTOMER',
      'COA',
      'TEST_REPORT',
      'QUOTATION',
      'PURCHASE_ORDER',
      'INVOICE',
      'PACKING_SLIP',
      'CERTIFICATE',
      'MSDS',
      'OTHER',
    ]),
    category: z.string().optional(),
    supplierId: z.string().uuid().optional().or(z.literal('')),
    customerId: z.string().uuid().optional().or(z.literal('')),
    batchId: z.string().uuid().optional().or(z.literal('')),
    tags: z.string().optional(),
    description: z.string().optional(),
    isPublic: z.boolean().optional().or(z.string()),
    expiresAt: z.string().optional(),
  }),
});

const updateSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').optional(),
    type: z
      .enum([
        'SUPPLIER',
        'CUSTOMER',
        'COA',
        'TEST_REPORT',
        'QUOTATION',
        'PURCHASE_ORDER',
        'INVOICE',
        'PACKING_SLIP',
        'CERTIFICATE',
        'MSDS',
        'OTHER',
      ])
      .optional(),
    category: z.string().optional(),
    tags: z.string().optional(),
    description: z.string().optional(),
    isPublic: z.boolean().optional().or(z.string()),
    expiresAt: z.string().optional(),
    supplierId: z.string().uuid().optional().or(z.literal('')),
    customerId: z.string().uuid().optional().or(z.literal('')),
    batchId: z.string().uuid().optional().or(z.literal('')),
  }),
});

// Routes
router.get(
  '/',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.SALES, UserRole.ACCOUNTS, UserRole.VIEWER),
  getDocuments
);
router.post(
  '/upload',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.SALES),
  upload.single('file'),
  validate(uploadSchema),
  uploadDocument
);
router.get(
  '/expiring',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.SALES, UserRole.ACCOUNTS, UserRole.VIEWER),
  getExpiringDocuments
);
router.get(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.SALES, UserRole.ACCOUNTS, UserRole.VIEWER),
  getDocument
);
router.put(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.SALES),
  validate(updateSchema),
  updateDocument
);
router.delete(
  '/:id',
  requireRole(UserRole.ADMIN),
  deleteDocument
);

export default router;
