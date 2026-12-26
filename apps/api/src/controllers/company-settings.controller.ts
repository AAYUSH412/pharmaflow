import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma } from '@repo/database';
import { uploadFile, CONTAINERS } from '../services/storage';
import { createAuditLog } from '../utils/audit';
import { verifyMagicBytes } from '../utils/file-validation';
import { getCached, clearCompanySettingsCache } from '../utils/cache';

const COMPANY_SETTINGS_CACHE_KEY = 'company-settings';

// Default terms and conditions matching the purchase order image
const DEFAULT_TERMS_CONDITIONS = [
  { id: 1, text: 'Material should be as per COA & Specification.' },
  { id: 2, text: 'Packing, Forwarding & Transportation charges should be included in the above rate.' },
  { id: 3, text: 'Material should be delivered on or before the expected date.' },
  { id: 4, text: 'Please send the original copy of COA along with the material.' },
  { id: 5, text: 'Payment will be made 100% in ADVANCE.' },
  { id: 6, text: 'In case of any quality issue, material will be rejected and returned at your cost.' },
  { id: 7, text: 'Subject to local jurisdiction only.' },
];

// Default factory address — left blank so each company fills in its own
const DEFAULT_FACTORY_ADDRESS = {
  factoryAddress: '',
  factoryAddressLine2: '',
  factoryCity: '',
  factoryState: '',
  factoryPincode: '',
  factoryPhone: '',
  factoryEmail: '',
};

/**
 * Get or initialize company settings
 * Ensures a single record exists (singleton pattern)
 */
export const getCompanySettings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Get existing settings or create default (cached for 5 min)
    let settings = await getCached(COMPANY_SETTINGS_CACHE_KEY, () => prisma.companySettings.findFirst());

    if (!settings) {
      // Create default settings if none exists
      settings = await prisma.companySettings.create({
        data: {
          name: 'Your Company',
          legalName: 'Your Company Private Limited',
          ...DEFAULT_FACTORY_ADDRESS,
          termsConditions: DEFAULT_TERMS_CONDITIONS,
          workingHours: 'Mon-Sat: 10:00 AM - 6:00 PM',
        },
      });
      // Prime cache so next read is fast
      clearCompanySettingsCache();
    }

    res.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update company settings
 * Only one record exists - single tenant architecture
 */
export const updateCompanySettings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Whitelist of allowed fields for security
    const allowedFields = [
      'name',
      'legalName',
      'tagline',
      'address',
      'addressLine2',
      'city',
      'state',
      'pincode',
      'phone',
      'email',
      'website',
      'gstin',
      'fssaiNo',
      'pan',
      'tan',
      'bankName',
      'bankAccount',
      'bankAccountName',
      'bankIfsc',
      'factoryAddress',
      'factoryAddressLine2',
      'factoryCity',
      'factoryState',
      'factoryPincode',
      'factoryPhone',
      'factoryEmail',
      'upiId',
      'workingHours',
      'termsConditions',
      'poPrefix',
      'invoicePrefix',
      'quotationPrefix',
      'batchPrefix',
      'stateCode',
      'defaultPaymentTerms',
      'defaultDeliveryTerms',
      'defaultJurisdiction',
      'authorizedSignatoryName',
      'authorizedSignatoryTitle',
      'logoUrl',
      'bankBranch',
      'bankAccountType',
      'poTermsConditions',
      'invoiceTermsConditions',
      'quotationTermsConditions',
      'gstConfig',
      'dlNo',
      'disclaimerText',
      'certifications',
    ];

    // Build update data from allowed fields only
    const updateData: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updateData[field] = req.body[field];
      }
    }

    // Ensure settings record exists
    let settings = await prisma.companySettings.findFirst();

    if (!settings) {
      // Create new with provided data + defaults
      settings = await prisma.companySettings.create({
        data: {
          ...DEFAULT_FACTORY_ADDRESS,
          termsConditions: DEFAULT_TERMS_CONDITIONS,
          ...updateData,
        },
      });
    } else {
      // Update existing
      settings = await prisma.companySettings.update({
        where: { id: settings.id },
        data: updateData,
      });
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'CompanySettings',
      entityId: settings.id,
      changes: Object.keys(updateData).length > 0 ? { fields: Object.keys(updateData) } : undefined,
      req,
    });

    // Invalidate cache so next read picks up the new values
    clearCompanySettingsCache();

    res.json({
      success: true,
      data: settings,
      message: 'Company settings updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Upload company logo to file storage
 */
export const uploadLogo = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: 'No file uploaded',
      });
      return;
    }

    // Validate file type (SVG excluded — can contain inline scripts / stored XSS)
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(req.file.mimetype)) {
      res.status(400).json({
        success: false,
        error: 'Invalid file type. Only PNG, JPG, and GIF are allowed for logo.',
      });
      return;
    }

    // Verify magic bytes (PNG/JPEG/GIF are checked strictly)
    if (!verifyMagicBytes(req.file.buffer, req.file.mimetype)) {
      res.status(400).json({
        success: false,
        error: `File content does not match claimed MIME type: ${req.file.mimetype}`,
      });
      return;
    }

    // Upload to file storage in assets container
    const { downloadUrl: fileUrl } = await uploadFile(
      req.file.buffer,
      CONTAINERS.ASSETS,
      req.file.originalname,
      req.file.mimetype
    );

    // Update company settings with logo URL
    let settings = await prisma.companySettings.findFirst();

    if (!settings) {
      // Create settings with logo
      settings = await prisma.companySettings.create({
        data: {
          name: 'Your Company',
          legalName: 'Your Company Private Limited',
          logoUrl: fileUrl,
          ...DEFAULT_FACTORY_ADDRESS,
          termsConditions: DEFAULT_TERMS_CONDITIONS,
        },
      });
    } else {
      // Update existing with new logo
      settings = await prisma.companySettings.update({
        where: { id: settings.id },
        data: { logoUrl: fileUrl },
      });
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'CompanySettings',
      entityId: settings.id,
      changes: { action: 'logo_upload', fileName: req.file?.originalname },
      req,
    });

    clearCompanySettingsCache();

    res.json({
      success: true,
      data: {
        logoUrl: fileUrl,
        settings,
      },
      message: 'Logo uploaded successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get default terms and conditions
 * Useful for resetting or previewing default terms
 */
export const getDefaultTermsConditions = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.json({
      success: true,
      data: DEFAULT_TERMS_CONDITIONS,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Reset terms and conditions to defaults
 */
export const resetTermsConditions = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let settings = await prisma.companySettings.findFirst();

    if (!settings) {
      // Create with default terms
      settings = await prisma.companySettings.create({
        data: {
          name: 'Your Company',
          legalName: 'Your Company Private Limited',
          ...DEFAULT_FACTORY_ADDRESS,
          termsConditions: DEFAULT_TERMS_CONDITIONS,
        },
      });
    } else {
      // Reset terms to default
      settings = await prisma.companySettings.update({
        where: { id: settings.id },
        data: { termsConditions: DEFAULT_TERMS_CONDITIONS },
      });
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'CompanySettings',
      entityId: settings.id,
      changes: { action: 'terms_reset_to_default' },
      req,
    });

    clearCompanySettingsCache();

    res.json({
      success: true,
      data: settings,
      message: 'Terms and conditions reset to defaults',
    });
  } catch (error) {
    next(error);
  }
};

