import { Router } from 'express';
import { z } from 'zod';
import type { Router as ExpressRouter } from 'express';
import {
  getInvoices,
  createInvoice,
  getNextInvoiceNumber,
  getInvoice,
  updateInvoice,
  deleteInvoice,
  generateInvoicePDF,
  getInvoicePdfUrl,
} from '../controllers/invoices.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';
import { pdfLimiter } from '../utils/rate-limiters';

const router: ExpressRouter = Router();

// ─── Validation schemas ───────────────────────────────────────────────────────

const getInvoicesSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    status: z.enum(['DRAFT', 'FINALIZED', 'CANCELLED']).optional(),
    customerId: z.string().uuid('Invalid customer ID').optional(),
    search: z.string().max(200).optional(),
    financialYear: z.string().max(10).optional(),
  }),
});

const invoiceItemSchema = z.object({
  id: z.string().uuid().optional(),
  productId: z.string().uuid().nullable().optional(),
  productName: z.string().min(1, 'Product name is required'),
  hsnCode: z.string().nullable().optional(),
  spec: z.string().nullable().optional(),
  make: z.string().nullable().optional(),
  quantity: z.number().positive('Quantity must be positive'),
  unit: z.string().min(1, 'Unit is required'),
  unitPrice: z.number().positive('Unit price must be positive'),
  gstRate: z.number().min(0).max(100).optional(),
});

const createInvoiceSchema = z.object({
  body: z.object({
    customerId: z.string().uuid('Invalid customer ID'),
    invoiceDate: z.string().optional(),
    dueDate: z.string().nullable().optional(),
    shippingAddress: z.string().nullable().optional(),
    discount: z.number().nonnegative('Discount must be non-negative').nullable().optional(),
    shippingCost: z.number().nonnegative('Shipping cost must be non-negative').nullable().optional(),
    notes: z.string().nullable().optional(),
    reverseCharge: z.boolean().nullable().optional(),
    eWayBillNo: z.string().nullable().optional(),
    dispatchDate: z.string().nullable().optional(),
    vehicleNo: z.string().nullable().optional(),
    items: z.array(invoiceItemSchema).min(1, 'At least one item is required'),
  }),
});

const updateInvoiceSchema = z.object({
  body: z.object({
    customerId: z.string().uuid('Invalid customer ID').optional(),
    invoiceDate: z.string().optional(),
    dueDate: z.string().nullable().optional(),
    shippingAddress: z.string().nullable().optional(),
    discount: z.number().nonnegative('Discount must be non-negative').nullable().optional(),
    shippingCost: z.number().nonnegative('Shipping cost must be non-negative').nullable().optional(),
    notes: z.string().nullable().optional(),
    reverseCharge: z.boolean().nullable().optional(),
    eWayBillNo: z.string().nullable().optional(),
    dispatchDate: z.string().nullable().optional(),
    vehicleNo: z.string().nullable().optional(),
    items: z.array(invoiceItemSchema).min(1, 'At least one item is required').optional(),
  }),
});

// ─── All routes require authentication ────────────────────────────────────────
router.use(authenticate);

// GET /api/invoices - List invoices (filter by status, customer)
router.get(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS, UserRole.PRODUCTION),
  validate(getInvoicesSchema),
  getInvoices
);

// POST /api/invoices - Create invoice
router.post(
  '/',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(createInvoiceSchema),
  createInvoice
);

// GET /api/invoices/next-invoice-number - Get next invoice number (INV/YY-YY/NNNNN format)
router.get(
  '/next-invoice-number',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  getNextInvoiceNumber
);

// GET /api/invoices/:id - Get invoice with items
router.get(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS, UserRole.PRODUCTION),
  getInvoice
);

// PUT /api/invoices/:id - Update invoice (DRAFT only)
router.put(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.SALES),
  validate(updateInvoiceSchema),
  updateInvoice
);

// DELETE /api/invoices/:id - Delete draft invoice only
router.delete(
  '/:id',
  requireRole(UserRole.ADMIN),
  deleteInvoice
);

// POST /api/invoices/:id/generate-pdf - Generate GST invoice PDF → Finalizes invoice
router.post(
  '/:id/generate-pdf',
  pdfLimiter,
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS),
  generateInvoicePDF
);

// GET /api/invoices/:id/pdf-url - Return a 1-hour SAS download URL for the generated PDF
router.get(
  '/:id/pdf-url',
  requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS),
  getInvoicePdfUrl
);

export default router;
