import { Router } from 'express';
import { z } from 'zod';
import {
  getInquiries,
  createInquiry,
  getInquiry,
  updateInquiry,
  deleteInquiry,
  updateInquiryStatus,
  addInquiryItem,
  updateInquiryItem,
  deleteInquiryItem,
  getFollowUps,
  createFollowUp,
  updateFollowUp,
  deleteFollowUp,
} from '../controllers/inquiries.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';

const router: ReturnType<typeof Router> = Router();

// ─── Validation schemas ──────────────────────────────────────────────────────

const inquiryStatusEnum = z.enum([
  'NEW', 'CONTACTED', 'QUOTATION_SENT', 'NEGOTIATING', 'CONFIRMED', 'CLOSED_WON', 'CLOSED_LOST',
]);

const getInquiriesSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    status: inquiryStatusEnum.optional(),
    customerId: z.string().uuid('Invalid customer ID').optional(),
    search: z.string().max(200).optional(),
  }),
});

const createInquirySchema = z.object({
  body: z.object({
    customerId: z.string().uuid('Invalid customer ID'),
    subject: z.string().min(1, 'Subject is required'),
    description: z.string().optional(),
    status: inquiryStatusEnum.optional(),
    items: z.array(
      z.object({
        productName: z.string().min(1, 'Product name is required'),
        quantity: z.number().positive('Quantity must be positive'),
        unit: z.string().min(1, 'Unit is required'),
        estimatedPrice: z.number().nonnegative('Price must be non-negative').optional(),
        remarks: z.string().optional(),
      })
    ).optional(),
  }),
});

const updateInquirySchema = z.object({
  body: z.object({
    customerId: z.string().uuid('Invalid customer ID').optional(),
    subject: z.string().min(1, 'Subject is required').optional(),
    description: z.string().optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    source: z.enum(['CALL', 'EMAIL', 'WEBSITE', 'REFERRAL', 'TRADE_SHOW', 'OTHER']).optional(),
    expectedDate: z.string().optional().nullable(),
  }),
});

const updateStatusSchema = z.object({
  body: z.object({
    status: inquiryStatusEnum,
    notes: z.string().optional(),
    followUpDate: z.string().optional(),
    followUpType: z.enum(['CALL', 'EMAIL', 'MEETING', 'STATUS_UPDATE']).optional(),
  }),
});

const addInquiryItemSchema = z.object({
  body: z.object({
    productName: z.string().min(1, 'Product name is required'),
    quantity: z.number().positive('Quantity must be positive'),
    unit: z.string().min(1, 'Unit is required'),
    estimatedPrice: z.number().nonnegative('Price must be non-negative').optional(),
    remarks: z.string().optional(),
  }),
});

const updateItemSchema = z.object({
  body: z.object({
    productName: z.string().min(1, 'Product name is required').optional(),
    quantity: z.number().positive('Quantity must be positive').optional(),
    unit: z.string().min(1, 'Unit is required').optional(),
    estimatedPrice: z.number().nonnegative('Price must be non-negative').optional(),
    remarks: z.string().optional(),
  }),
});

const createFollowUpSchema = z.object({
  body: z.object({
    date: z.string().datetime().optional(),
    type: z.enum(['CALL', 'EMAIL', 'MEETING', 'STATUS_UPDATE']).optional(),
    notes: z.string().optional(),
    completed: z.boolean().optional(),
  }),
});

const updateFollowUpSchema = z.object({
  body: z.object({
    date: z.string().datetime().optional(),
    type: z.enum(['CALL', 'EMAIL', 'MEETING', 'STATUS_UPDATE']).optional(),
    notes: z.string().optional(),
    completed: z.boolean().optional(),
  }),
});

// ─── All routes require authentication ───────────────────────────────────────
router.use(authenticate);

// ─── Routes ──────────────────────────────────────────────────────────────────

router.get(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS, UserRole.PRODUCTION),
  validate(getInquiriesSchema),
  getInquiries
);

router.post(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(createInquirySchema),
  createInquiry
);

router.get(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS, UserRole.PRODUCTION),
  getInquiry
);

router.put(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(updateInquirySchema),
  updateInquiry
);

router.delete(
  '/:id',
  requireRole(UserRole.ADMIN),
  deleteInquiry
);

router.put(
  '/:id/status',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(updateStatusSchema),
  updateInquiryStatus
);

// ─── Follow-up routes ───────────────────────────────────────────────────────────

router.get(
  '/:id/follow-ups',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS, UserRole.PRODUCTION),
  getFollowUps
);

router.post(
  '/:id/follow-ups',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(createFollowUpSchema),
  createFollowUp
);

router.put(
  '/follow-ups/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(updateFollowUpSchema),
  updateFollowUp
);

router.delete(
  '/follow-ups/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  deleteFollowUp
);

// ─── Item routes ───────────────────────────────────────────────────────────────

router.post(
  '/:id/items',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(addInquiryItemSchema),
  addInquiryItem
);

router.put(
  '/:id/items/:itemId',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(updateItemSchema),
  updateInquiryItem
);

router.delete(
  '/:id/items/:itemId',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  deleteInquiryItem
);

export default router;
