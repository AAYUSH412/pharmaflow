import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { isAdmin } from '../middleware/role';
import { createUploadMiddleware } from '../utils/upload-factory';
import {
  getCompanySettings,
  updateCompanySettings,
  uploadLogo,
  getDefaultTermsConditions,
  resetTermsConditions,
} from '../controllers/company-settings.controller';

const router: ReturnType<typeof Router> = Router();

const LOGO_MIMES = ['image/jpeg', 'image/png', 'image/gif'];
const upload = createUploadMiddleware(LOGO_MIMES, 5);

// Validation schemas
const updateSettingsSchema = z.object({
  body: z.object({
    // Company Info
    name: z.string().min(1).max(200).optional(),
    legalName: z.string().min(1).max(200).optional(),
    tagline: z.string().max(200).optional(),

    // Contact
    address: z.string().max(500).optional(),
    addressLine2: z.string().max(500).optional(),
    city: z.string().max(100).optional(),
    state: z.string().max(100).optional(),
    pincode: z.string().max(20).optional(),
    phone: z.string().max(50).optional(),
    email: z.string().email().max(150).optional(),
    website: z.string()
      .regex(
        /^(https?:\/\/)?(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&/=]*)$/,
        'Invalid url'
      )
      .max(200)
      .optional()
      .or(z.literal(''))
      .or(z.null()),

    // Tax & Compliance
    gstin: z.string().max(20).optional(),
    fssaiNo: z.string().max(50).optional().or(z.literal('')).or(z.null()),
    pan: z.string().max(20).optional().or(z.literal('')).or(z.null()),
    tan: z.string().max(20).optional().or(z.literal('')).or(z.null()),

    // Banking
    bankName: z.string().max(100).optional().or(z.literal('')).or(z.null()),
    bankBranch: z.string().max(100).optional().or(z.literal('')).or(z.null()),
    bankAccount: z.string().max(50).optional().or(z.literal('')).or(z.null()),
    bankAccountName: z.string().max(200).optional().or(z.literal('')).or(z.null()),
    bankAccountType: z.string().max(20).optional().or(z.literal('')).or(z.null()),
    bankIfsc: z.string().max(20).optional().or(z.literal('')).or(z.null()),

    // Factory/Shipping Address
    factoryAddress: z.string().max(500).optional().or(z.literal('')).or(z.null()),
    factoryAddressLine2: z.string().max(500).optional().or(z.literal('')).or(z.null()),
    factoryCity: z.string().max(100).optional().or(z.literal('')).or(z.null()),
    factoryState: z.string().max(100).optional().or(z.literal('')).or(z.null()),
    factoryPincode: z.string().max(20).optional().or(z.literal('')).or(z.null()),
    factoryPhone: z.string().max(50).optional().or(z.literal('')).or(z.null()),
    factoryEmail: z.string().email().max(150).optional().or(z.literal('')).or(z.null()),

    // Payment & Business Info
    upiId: z.string().max(100).optional().or(z.literal('')).or(z.null()),
    workingHours: z.string().max(100).optional().or(z.literal('')).or(z.null()),

    // Terms & Conditions (array of objects with id and text)
    termsConditions: z
      .array(z.object({ id: z.union([z.number(), z.string()]), text: z.string().min(1) }))
      .optional(),
    poTermsConditions: z
      .array(z.object({ id: z.union([z.number(), z.string()]), text: z.string().min(1) }))
      .optional(),
    invoiceTermsConditions: z
      .array(z.object({ id: z.union([z.number(), z.string()]), text: z.string().min(1) }))
      .optional(),
    quotationTermsConditions: z
      .array(z.object({ id: z.union([z.number(), z.string()]), text: z.string().min(1) }))
      .optional(),

    // Document Settings
    poPrefix: z.string().max(20).optional(),
    invoicePrefix: z.string().max(20).optional(),
    quotationPrefix: z.string().max(20).optional(),
    batchPrefix: z.string().max(20).optional(),
    stateCode: z.string().max(10).optional(),
    defaultPaymentTerms: z.string().max(100).optional(),
    defaultDeliveryTerms: z.string().max(200).optional().or(z.literal('')).or(z.null()),
    defaultJurisdiction: z.string().max(200).optional(),
    authorizedSignatoryName: z.string().max(100).optional(),
    authorizedSignatoryTitle: z.string().max(100).optional(),

    // Drug licence / certifications
    dlNo: z.string().max(100).optional().or(z.literal('')).or(z.null()),
    disclaimerText: z.string().max(2000).optional().or(z.literal('')).or(z.null()),
    certifications: z.string().max(500).optional().or(z.literal('')).or(z.null()),

    // Logo URL (can be updated manually or via upload)
    logoUrl: z.string()
      .regex(
        /^(https?:\/\/)?(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&/=]*)$/,
        'Invalid url'
      )
      .max(500)
      .optional()
      .or(z.literal(''))
      .or(z.null()),
  }),
});

// All routes require authentication
router.use(authenticate);

// Routes
router.get('/', getCompanySettings);
router.put('/', isAdmin, validate(updateSettingsSchema), updateCompanySettings);
router.post('/logo', isAdmin, upload.single('logo'), uploadLogo);
router.get('/terms-default', getDefaultTermsConditions);
router.post('/terms-reset', isAdmin, resetTermsConditions);

export default router;
