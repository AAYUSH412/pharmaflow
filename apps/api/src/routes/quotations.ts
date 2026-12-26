import { Router } from 'express';
import { z } from 'zod';
import {
  getQuotations,
  createQuotation,
  getQuotation,
  updateQuotation,
  deleteQuotation,
  updateQuotationStatus,
  generateQuotationPDFHandler,
  getQuotationPdfUrl,
  getNextQuotationNumber,
} from '../controllers/quotations.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';
import { pdfLimiter } from '../utils/rate-limiters';

const router: ReturnType<typeof Router> = Router();

// ─── Validation schemas ───────────────────────────────────────────────────────

const getQuotationsSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    search: z.string().optional(),
    status: z.enum(['DRAFT', 'SENT', 'VIEWED', 'ACCEPTED', 'REJECTED', 'EXPIRED']).optional(),
    customerId: z.string().optional(),
  }),
});

const quotationItemSchema = z.object({
  productId: z.string().uuid('Invalid product ID').optional().nullable(),
  productName: z.string().min(1, 'Product name is required'),
  quantity: z.number().positive('Quantity must be positive'),
  unit: z.string().min(1, 'Unit is required'),
  spec: z.string().optional(),
  unitPrice: z.number().positive('Unit price must be positive'),
  gstRate: z.number().min(0).max(28).default(18),
  hsnCode: z.string().optional(),
  make: z.string().optional(),
  notes: z.string().optional(),
});

const createQuotationSchema = z.object({
  body: z.object({
    customerId: z.string().min(1, 'Customer ID is required'),
    inquiryId: z.string().optional(),
    validUntil: z.string().datetime('validUntil must be a valid ISO datetime'),
    discount: z.number().min(0).optional(),
    shippingCost: z.number().min(0).optional(),
    notes: z.string().optional(),
    placeOfSupply: z.string().optional(),
    items: z.array(quotationItemSchema).min(1, 'At least one item is required'),
  }),
});

const updateQuotationSchema = z.object({
  body: z.object({
    validUntil: z.string().datetime().optional(),
    discount: z.number().min(0).optional(),
    shippingCost: z.number().min(0).optional(),
    notes: z.string().optional(),
    placeOfSupply: z.string().optional(),
    items: z.array(quotationItemSchema).min(1).optional(),
  }),
});

const updateQuotationStatusSchema = z.object({
  body: z.object({
    status: z.enum(['SENT', 'VIEWED', 'ACCEPTED', 'REJECTED', 'EXPIRED']),
  }),
});

// ─── All routes require authentication ───────────────────────────────────────

router.use(authenticate);

// ─── Routes ──────────────────────────────────────────────────────────────────

router.get(
  '/next-quotation-number',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION),
  getNextQuotationNumber
);

router.get(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS),
  validate(getQuotationsSchema),
  getQuotations
);

router.post(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(createQuotationSchema),
  createQuotation
);

router.get(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS),
  getQuotation
);

router.put(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(updateQuotationSchema),
  updateQuotation
);

router.delete(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  deleteQuotation
);

router.patch(
  '/:id/status',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(updateQuotationStatusSchema),
  updateQuotationStatus
);

router.put(
  '/:id/status',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(updateQuotationStatusSchema),
  updateQuotationStatus
);

router.post(
  '/:id/generate-pdf',
  pdfLimiter,
  requireRole(UserRole.ADMIN, UserRole.SALES),
  generateQuotationPDFHandler
);

router.get(
  '/:id/pdf-url',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS),
  getQuotationPdfUrl
);

export default router;
