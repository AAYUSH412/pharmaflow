import { Router } from 'express';
import type { Router as ExpressRouter } from 'express';
import { z } from 'zod';
import {
  getPackagingApprovals,
  createPackagingApproval,
  getPackagingApproval,
  updatePackagingStatus,
  uploadPackagingFile,
  approvePackagingApproval,
  deletePackagingApproval,
  getPackagingFiles,
  deletePackagingFile,
} from '../controllers/packaging.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole, isProduction, isAdmin } from '../middleware/role';
import { createUploadMiddleware } from '../utils/upload-factory';
import { validate } from '../middleware/validation';

// CDR has no standard MIME — different OS/browser combos send different values
const PACKAGING_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/octet-stream',      // generic binary / CDR from Chrome/Firefox
  'application/x-cdr',            // CorelDRAW on Windows (most common)
  'image/x-cdr',                  // CorelDRAW on some Linux/macOS tools
  'application/cdr',              // CorelDRAW explicit variant
  'application/coreldraw',        // CorelDRAW on older Windows
  'application/vnd.corel-draw',   // CorelDRAW vendor MIME
  'application/x-coreldraw',      // CorelDRAW on some systems
];
const upload = createUploadMiddleware(PACKAGING_MIMES, 50);

const createPackagingSchema = z.object({
  body: z.object({
    batchId: z.string().uuid('batchId must be a valid UUID'),
    artworkName: z.string().optional(),
    notes: z.string().optional(),
  }),
});

const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(['DRAFT', 'ARTWORK_SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'FINAL_APPROVED']),
    notes: z.string().optional(),
  }),
});

const approvePackagingSchema = z.object({
  body: z.object({
    notes: z.string().optional(),
  }),
});

const getPackagingSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'page must be a number').optional().default('1'),
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional().default('20'),
    status: z.enum(['DRAFT', 'ARTWORK_SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'FINAL_APPROVED']).optional(),
    batchId: z.string().uuid('Invalid batch ID').optional(),
    search: z.string().max(200).optional(),
  }),
});

const router: ExpressRouter = Router();

// All routes require authentication
router.use(authenticate);

// Role for viewing packaging (all authenticated roles)
const canViewPackaging = requireRole(
  UserRole.ADMIN, UserRole.PRODUCTION, UserRole.SALES, UserRole.ACCOUNTS, UserRole.VIEWER
);

// GET /api/packaging - List all packaging approvals
router.get('/', canViewPackaging, validate(getPackagingSchema), getPackagingApprovals);

// POST /api/packaging - Create packaging approval
router.post('/', isProduction, validate(createPackagingSchema), createPackagingApproval);

// DELETE /api/packaging/files/:fileId - Delete a specific file (before /:id to avoid collision)
router.delete('/files/:fileId', isProduction, deletePackagingFile);

// DELETE /api/packaging/:id - Delete draft packaging approval
router.delete('/:id', isProduction, deletePackagingApproval);

// GET /api/packaging/:id - Get packaging approval with files
router.get('/:id', canViewPackaging, getPackagingApproval);

// PUT /api/packaging/:id/status - Update status
router.put('/:id/status', isProduction, validate(updateStatusSchema), updatePackagingStatus);

// GET /api/packaging/:id/files - List all files for a packaging approval
router.get('/:id/files', canViewPackaging, getPackagingFiles);

// POST /api/packaging/:id/files - Upload CDR file version
router.post('/:id/files', isProduction, upload.single('file'), uploadPackagingFile);

// PUT /api/packaging/:id/approve - Final approval
router.put('/:id/approve', isProduction, validate(approvePackagingSchema), approvePackagingApproval);

export default router;
