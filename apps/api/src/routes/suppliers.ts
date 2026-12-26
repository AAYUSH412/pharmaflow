import { Router } from 'express';
import { z } from 'zod';
import {
  getSuppliers,
  createSupplier,
  getSupplier,
  updateSupplier,
  deleteSupplier,
  activateSupplier,
  permanentDeleteSupplier,
  getSupplierPurchaseOrders,
  getSupplierDocuments,
  getSupplierRateHistory,
} from '../controllers/suppliers.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { requireRole, UserRole } from '../middleware/role';

const router: ReturnType<typeof Router> = Router();

// Validation schemas
const getSuppliersSchema = z.object({
  query: z.object({
    search: z.string().optional(),
    page: z.string().regex(/^\d+$/).optional(),
    limit: z.string().regex(/^\d+$/).optional(),
    sort: z.string().optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
    isActive: z.enum(['true', 'false', 'all']).optional(),
  }),
});

const createSupplierSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    contactPerson: z.string().optional(),
    email: z.string().email('Invalid email').optional().or(z.literal('')),
    phone: z.string().optional(),
    gstin: z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format').optional().or(z.literal('')),
    pan: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
    website: z.string().optional(),
    paymentTerms: z.number().optional(),
    creditLimit: z.number().optional(),
    rating: z.number().min(1).max(5).optional(),
    notes: z.string().optional(),
  }),
});

const updateSupplierSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').optional(),
    contactPerson: z.string().optional(),
    email: z.string().email('Invalid email').optional().or(z.literal('')),
    phone: z.string().optional(),
    gstin: z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format').optional().or(z.literal('')),
    pan: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
    website: z.string().optional(),
    paymentTerms: z.number().optional(),
    creditLimit: z.number().optional(),
    rating: z.number().min(1).max(5).optional(),
    notes: z.string().optional(),
    isActive: z.boolean().optional(),
  }),
});

// All routes require authentication
router.use(authenticate);

// Routes
router.get('/', requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.ACCOUNTS, UserRole.SALES), validate(getSuppliersSchema), getSuppliers);
router.post('/', requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.SALES), validate(createSupplierSchema), createSupplier);
router.get('/:id', requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.ACCOUNTS, UserRole.SALES), getSupplier);
router.put('/:id', requireRole(UserRole.ADMIN, UserRole.PRODUCTION), validate(updateSupplierSchema), updateSupplier);
router.delete('/:id', requireRole(UserRole.ADMIN), deleteSupplier);
router.put('/:id/activate', requireRole(UserRole.ADMIN), activateSupplier);
router.delete('/:id/permanent', requireRole(UserRole.ADMIN), permanentDeleteSupplier);
router.get('/:id/purchase-orders', requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.ACCOUNTS), getSupplierPurchaseOrders);
router.get('/:id/documents', requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.ACCOUNTS), getSupplierDocuments);
router.get('/:id/rate-history', requireRole(UserRole.ADMIN, UserRole.PRODUCTION, UserRole.ACCOUNTS), getSupplierRateHistory);

export default router;
