import { Router } from 'express';
import { z } from 'zod';
import {
  getPayments,
  createPayment,
  createBatchPayment,
  getPayment,
  updatePayment,
  deletePayment,
  getCustomerPayments,
  getSupplierPayments,
  getOverdueInvoices,
} from '../controllers/payments.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';

const router: ReturnType<typeof Router> = Router();

// ─── Validation schemas ───────────────────────────────────────────────────────

const getPaymentsSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    type: z.enum(['RECEIPT', 'PAYMENT']).optional(),
    entityType: z.enum(['CUSTOMER', 'SUPPLIER']).optional(),
    entityId: z.string().optional(),
    customerId: z.string().optional(),
    supplierId: z.string().optional(),
    invoiceId: z.string().optional(),
    purchaseOrderId: z.string().optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
  }),
});

const createPaymentSchema = z.object({
  body: z.object({
    type: z.enum(['RECEIPT', 'PAYMENT']),
    entityType: z.enum(['CUSTOMER', 'SUPPLIER']),
    entityId: z.string().min(1, 'Entity ID is required'),
    amount: z.number().positive('Amount must be positive'),
    paymentDate: z.string().datetime().optional(),
    paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'DD', 'UPI', 'CREDIT_CARD', 'OTHER']).optional(),
    referenceNumber: z.string().optional(),
    notes: z.string().optional(),
    invoiceId: z.string().optional(),
    purchaseOrderId: z.string().optional(),
  }).refine(
    (data) => {
      if (data.type === 'RECEIPT' && data.entityType !== 'CUSTOMER') return false;
      if (data.type === 'PAYMENT' && data.entityType !== 'SUPPLIER') return false;
      return true;
    },
    { message: 'RECEIPT must be linked to CUSTOMER; PAYMENT must be linked to SUPPLIER' }
  ),
});

const createBatchPaymentSchema = z.object({
  body: z.object({
    type: z.enum(['RECEIPT', 'PAYMENT']),
    entityType: z.enum(['CUSTOMER', 'SUPPLIER']),
    entityId: z.string().min(1, 'Entity ID is required'),
    paymentDate: z.string().datetime().optional(),
    paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'DD', 'UPI', 'CREDIT_CARD', 'OTHER']).optional(),
    referenceNumber: z.string().optional(),
    notes: z.string().optional(),
    allocations: z.array(
      z.object({
        amount: z.number().positive('Amount must be positive'),
        invoiceId: z.string().optional(),
        purchaseOrderId: z.string().optional(),
      }).refine(
        (data) => data.invoiceId || data.purchaseOrderId,
        { message: 'Each allocation must be linked to an invoice or purchase order' }
      )
    ).min(1, 'At least one allocation is required'),
  }).refine(
    (data) => {
      if (data.type === 'RECEIPT' && data.entityType !== 'CUSTOMER') return false;
      if (data.type === 'PAYMENT' && data.entityType !== 'SUPPLIER') return false;
      return true;
    },
    { message: 'RECEIPT must be linked to CUSTOMER; PAYMENT must be linked to SUPPLIER' }
  ),
});

const updatePaymentSchema = z.object({
  body: z.object({
    amount: z.number().positive('Amount must be positive').optional(),
    paymentDate: z.string().datetime().optional(),
    paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'DD', 'UPI', 'CREDIT_CARD', 'OTHER']).optional(),
    referenceNumber: z.string().optional(),
    notes: z.string().optional(),
  }),
});

// ─── All routes require authentication ───────────────────────────────────────

router.use(authenticate);

// ─── Entity-specific routes (defined BEFORE /:id to avoid collision) ─────────

router.get(
  '/overdue',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.SALES),
  getOverdueInvoices
);

router.get(
  '/customer/:customerId',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.SALES),
  getCustomerPayments
);

router.get(
  '/supplier/:supplierId',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.SALES, UserRole.PRODUCTION),
  getSupplierPayments
);

// ─── CRUD routes ──────────────────────────────────────────────────────────────

router.get(
  '/',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.SALES, UserRole.PRODUCTION),
  validate(getPaymentsSchema),
  getPayments
);

router.post(
  '/',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS),
  validate(createPaymentSchema),
  createPayment
);

router.post(
  '/batch',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS),
  validate(createBatchPaymentSchema),
  createBatchPayment
);

router.get(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.SALES, UserRole.PRODUCTION),
  getPayment
);

router.put(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS),
  validate(updatePaymentSchema),
  updatePayment
);

router.delete(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS),
  deletePayment
);

export default router;
