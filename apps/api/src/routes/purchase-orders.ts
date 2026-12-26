import { Router } from 'express';
import { z } from 'zod';
import {
  getPurchaseOrders,
  createPurchaseOrder,
  getPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
  updatePurchaseOrderStatus,
  generatePurchaseOrderPDF,
  getPurchaseOrderPdfUrl,
  receivePurchaseOrder,
  getNextPONumber,
} from '../controllers/purchase-orders.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';
import { pdfLimiter } from '../utils/rate-limiters';

const router: ReturnType<typeof Router> = Router();

// Validation schemas
const getPurchaseOrdersSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    search: z.string().optional(),
    status: z.enum(['DRAFT', 'SENT', 'CONFIRMED', 'PARTIAL_DELIVERY', 'COMPLETED', 'CANCELLED']).optional(),
    supplierId: z.string().uuid('Invalid supplier ID').optional(),
  }),
});

const createPurchaseOrderSchema = z.object({
  body: z.object({
    supplierId: z.string().uuid('Invalid supplier ID'),
    expectedDate: z.string().nullable().optional(),
    discount: z.number().nonnegative('Discount must be non-negative').nullable().optional(),
    shippingCost: z.number().nonnegative('Shipping cost must be non-negative').nullable().optional(),
    notes: z.string().nullable().optional(),
    transportName: z.string().nullable().optional(),
    transportMode: z.string().nullable().optional(),
    transportVehicleNo: z.string().nullable().optional(),
    placeOfSupply: z.string().nullable().optional(),
    eWayBillNo: z.string().nullable().optional(),
    isReverseCharge: z.boolean().nullable().optional(),
    items: z.array(
      z.object({
        rawMaterialId: z.preprocess(
          (value) => (value === '' ? null : value),
          z.string().uuid('Invalid raw material ID').nullable().optional()
        ),
        productName: z.string().min(1, 'Product name is required'),
        hsnCode: z.string().nullable().optional(),
        quantity: z.number().positive('Quantity must be positive'),
        unit: z.string().min(1, 'Unit is required'),
        spec: z.string().nullable().optional(),
        unitPrice: z.number().positive('Unit price must be positive'),
        taxableValue: z.number().positive('Taxable value must be positive').optional(), // Value before GST
        gstRate: z.number().min(0).max(100).optional(),
        amount: z.number().positive('Amount must be positive').optional(), // Total amount including GST
      })
    ).min(1, 'At least one item is required'),
  }),
});

const updatePurchaseOrderSchema = z.object({
  body: z.object({
    supplierId: z.string().uuid('Invalid supplier ID').optional(),
    expectedDate: z.string().nullable().optional(),
    discount: z.number().nonnegative('Discount must be non-negative').nullable().optional(),
    shippingCost: z.number().nonnegative('Shipping cost must be non-negative').nullable().optional(),
    notes: z.string().nullable().optional(),
    transportName: z.string().nullable().optional(),
    transportMode: z.string().nullable().optional(),
    transportVehicleNo: z.string().nullable().optional(),
    placeOfSupply: z.string().nullable().optional(),
    eWayBillNo: z.string().nullable().optional(),
    isReverseCharge: z.boolean().nullable().optional(),
  }),
});

const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(['DRAFT', 'SENT', 'CONFIRMED', 'PARTIAL_DELIVERY', 'COMPLETED', 'CANCELLED'], {
      errorMap: () => ({ message: 'Invalid status' }),
    }),
  }),
});

const receiveSchema = z.object({
  body: z.object({
    items: z.array(
      z.object({
        itemId: z.string().uuid('Invalid item ID'),
        receivedQty: z.number().positive('Received quantity must be positive'),
      })
    ).min(1, 'At least one item must be received'),
  }),
});

// All routes require authentication
router.use(authenticate);

// Routes — role-based access control
router.get('/', requireRole(UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS, UserRole.ADMIN), validate(getPurchaseOrdersSchema), getPurchaseOrders);
router.post('/', requireRole(UserRole.SALES, UserRole.ADMIN), validate(createPurchaseOrderSchema), createPurchaseOrder);
router.get('/next-po-number', requireRole(UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS, UserRole.ADMIN), getNextPONumber);
router.get('/:id', requireRole(UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS, UserRole.ADMIN), getPurchaseOrder);
router.put('/:id', requireRole(UserRole.SALES, UserRole.ADMIN), validate(updatePurchaseOrderSchema), updatePurchaseOrder);
router.delete('/:id', requireRole(UserRole.ADMIN), deletePurchaseOrder);
router.put('/:id/status', requireRole(UserRole.SALES, UserRole.PRODUCTION, UserRole.ADMIN), validate(updateStatusSchema), updatePurchaseOrderStatus);
router.post('/:id/generate-pdf', pdfLimiter, requireRole(UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS, UserRole.ADMIN), generatePurchaseOrderPDF);
router.get('/:id/pdf-url', requireRole(UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS, UserRole.ADMIN), getPurchaseOrderPdfUrl);
router.post('/:id/receive', requireRole(UserRole.PRODUCTION, UserRole.ADMIN), validate(receiveSchema), receivePurchaseOrder);

export default router;
