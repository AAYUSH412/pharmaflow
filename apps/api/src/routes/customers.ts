import { Router } from 'express';
import { z } from 'zod';
import {
  getCustomers,
  createCustomer,
  getCustomer,
  updateCustomer,
  deleteCustomer,
  activateCustomer,
  permanentDeleteCustomer,
  getCustomerInquiries,
  getCustomerInvoices,
  getCustomerOutstanding,
} from '../controllers/customers.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { requireRole, UserRole, isSales } from '../middleware/role';

const router: ReturnType<typeof Router> = Router();

// Validation schemas
const createCustomerSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    contactPerson: z.string().optional(),
    email: z.string().email('Invalid email').optional().or(z.literal('')),
    phone: z.string().optional(),
    gstin: z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format').optional().or(z.literal('')),
    pan: z.string().optional(),
    drugLicenseNo: z.string().max(50).optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
    shippingAddress: z.string().optional(),
    shippingCity: z.string().optional(),
    shippingState: z.string().optional(),
    shippingPincode: z.string().optional(),
    website: z.string().optional(),
    paymentTerms: z.number().optional(),
    creditLimit: z.number().optional(),
    customerType: z.enum(['REGULAR', 'DISTRIBUTOR', 'RETAILER', 'EXPORT']).optional(),
    rating: z.number().min(1).max(5).optional(),
    notes: z.string().optional(),
  }),
});

const updateCustomerSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').optional(),
    contactPerson: z.string().optional(),
    email: z.string().email('Invalid email').optional().or(z.literal('')),
    phone: z.string().optional(),
    gstin: z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format').optional().or(z.literal('')),
    pan: z.string().optional(),
    drugLicenseNo: z.string().max(50).optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
    shippingAddress: z.string().optional(),
    shippingCity: z.string().optional(),
    shippingState: z.string().optional(),
    shippingPincode: z.string().optional(),
    website: z.string().optional(),
    paymentTerms: z.number().optional(),
    creditLimit: z.number().optional(),
    customerType: z.enum(['REGULAR', 'DISTRIBUTOR', 'RETAILER', 'EXPORT']).optional(),
    rating: z.number().min(1).max(5).optional(),
    notes: z.string().optional(),
    isActive: z.boolean().optional(),
  }),
});

// All routes require authentication
router.use(authenticate);

// Role for viewing customer financial data
const canViewCustomers = requireRole(UserRole.ADMIN, UserRole.SALES, UserRole.ACCOUNTS);

// Routes
router.get('/', canViewCustomers, getCustomers);
router.post('/', isSales, validate(createCustomerSchema), createCustomer);
router.get('/:id', canViewCustomers, getCustomer);
router.put('/:id', isSales, validate(updateCustomerSchema), updateCustomer);
router.delete('/:id', isSales, deleteCustomer);
router.put('/:id/activate', isSales, activateCustomer);
router.delete('/:id/permanent', requireRole(UserRole.ADMIN), permanentDeleteCustomer);
router.get('/:id/inquiries', canViewCustomers, getCustomerInquiries);
router.get('/:id/invoices', canViewCustomers, getCustomerInvoices);
router.get('/:id/outstanding', canViewCustomers, getCustomerOutstanding);

export default router;
