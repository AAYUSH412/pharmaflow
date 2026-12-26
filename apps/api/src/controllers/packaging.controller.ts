import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import type { PackagingStatus } from '@repo/database';
import logger from '../utils/logger';
import { z } from 'zod';
import { createAuditLog } from '../utils/audit';
import path from 'path';
import { uploadFile, deleteFile, generateSecureUrl, CONTAINERS } from '../services/storage';
import { verifyMagicBytes } from '../utils/file-validation';
import { parsePagination } from '../utils/pagination';

class PackagingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PackagingValidationError';
  }
}

const getParamString = (value: unknown): string => (typeof value === 'string' ? value : '');

// Validation schemas
const createPackagingSchema = z.object({
  batchId: z.string().uuid(),
  artworkName: z.string().optional(),
  notes: z.string().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['DRAFT', 'ARTWORK_SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'FINAL_APPROVED']),
  notes: z.string().optional(),
});

const approvePackagingSchema = z.object({
  notes: z.string().optional(),
});

// ============================================
// GET /api/packaging
// ============================================
export const getPackagingApprovals = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : '';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.PackagingApprovalWhereInput = {};

    if (status) {
      where.status = status as PackagingStatus;
    }

    if (batchId) {
      where.batchId = batchId;
    }

    if (search) {
      where.OR = [
        { batch: { batchNumber: { contains: search, mode: 'insensitive' } } },
        { artworkName: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [packagingApprovals, total] = await Promise.all([
      prisma.packagingApproval.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          batch: {
            select: {
              id: true,
              batchNumber: true,
              formulation: {
                select: {
                  name: true,
                },
              },
            },
          },
          files: {
            orderBy: { createdAt: 'desc' },
          },
          _count: {
            select: {
              files: true,
            },
          },
        },
      }),
      prisma.packagingApproval.count({ where }),
    ]);

    res.json({
      success: true,
      data: packagingApprovals,
      meta: {
        page,
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// POST /api/packaging
// ============================================
export const createPackagingApproval = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation = createPackagingSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: validation.error.errors,
      });
      return;
    }

    const { batchId, artworkName, notes } = validation.data;

    const packagingApproval = await prisma.$transaction(async (tx) => {
      const batch = await tx.batchRecord.findUnique({ where: { id: batchId } });
      if (!batch) {
        throw new PackagingValidationError('Batch not found');
      }
      const existing = await tx.packagingApproval.findFirst({ where: { batchId } });
      if (existing) {
        throw new PackagingValidationError('Packaging approval already exists for this batch');
      }
      return tx.packagingApproval.create({
        data: {
          batchId,
          artworkName,
          notes,
          status: 'DRAFT',
        },
        include: {
          batch: {
            select: {
              id: true,
              batchNumber: true,
              formulation: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      });
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'PackagingApproval',
      entityId: packagingApproval.id,
      changes: { batchId, artworkName },
      req,
    });

    res.status(201).json({
      success: true,
      data: packagingApproval,
      message: 'Packaging approval created successfully',
    });
  } catch (error) {
    if (error instanceof PackagingValidationError) {
      const status = error.message === 'Batch not found' ? 404 : 400;
      res.status(status).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
};

// ============================================
// GET /api/packaging/:id
// ============================================
export const getPackagingApproval = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid packaging approval id' });
      return;
    }

    const packagingApproval = await prisma.packagingApproval.findUnique({
      where: { id },
      include: {
        batch: {
          select: {
            id: true,
            batchNumber: true,
            formulation: {
              select: {
                name: true,
              },
            },
          },
        },
        files: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!packagingApproval) {
      res.status(404).json({
        success: false,
        error: 'Packaging approval not found',
      });
      return;
    }

    // Generate SAS URLs for all embedded files (plain blob URLs are not accessible on private containers)
    const filesWithSasUrls = await Promise.all(
      packagingApproval.files.map(async (file) => {
        const blobName = file.fileUrl.split('/').pop() || '';
        const sasUrl = blobName
          ? await generateSecureUrl(CONTAINERS.PACKAGING, blobName, 720, 'inline')
          : file.fileUrl;
        return { ...file, fileUrl: sasUrl };
      })
    );

    res.json({
      success: true,
      data: { ...packagingApproval, files: filesWithSasUrls },
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/packaging/:id/status
// ============================================
export const updatePackagingStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid packaging approval id' });
      return;
    }

    const validation = updateStatusSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: validation.error.errors,
      });
      return;
    }

    const { status, notes } = validation.data;

    const packagingApproval = await prisma.packagingApproval.update({
      where: { id },
      data: {
        status,
        notes: notes || undefined,
      },
      include: {
        batch: {
          select: {
            id: true,
            batchNumber: true,
            formulation: {
              select: {
                name: true,
              },
            },
          },
        },
        files: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'STATUS_CHANGE',
      entity: 'PackagingApproval',
      entityId: id,
      changes: { status, notes },
      req,
    });

    res.json({
      success: true,
      data: packagingApproval,
      message: 'Packaging approval status updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// POST /api/packaging/:id/files
// ============================================
export const uploadPackagingFile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid packaging approval id' });
      return;
    }

    // Check if file was uploaded
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: 'No file uploaded',
      });
      return;
    }

    // Verify magic bytes (CDR has no standard signature — allowUnknown=true; PDF/PNG/JPEG are checked)
    const isCDR = ['application/cdr', 'application/octet-stream', 'application/vnd.corel-draw', 'application/x-coreldraw'].includes(req.file.mimetype);
    if (!verifyMagicBytes(req.file.buffer, req.file.mimetype, isCDR)) {
      res.status(400).json({
        success: false,
        error: `File content does not match claimed MIME type: ${req.file.mimetype}`,
      });
      return;
    }

    const notes = typeof req.body.notes === 'string' ? req.body.notes : '';

    // Get existing packaging approval to determine version
    const packagingApproval = await prisma.packagingApproval.findUnique({
      where: { id },
      include: { files: true },
    });

    if (!packagingApproval) {
      res.status(404).json({
        success: false,
        error: 'Packaging approval not found',
      });
      return;
    }

    // Determine version number (count only active files, not soft-deleted)
    const fileCount = packagingApproval.files.filter(f => !f.deletedAt).length;
    const version = `v${fileCount + 1}`;

    // Generate unique blob name for file storage
    const fileExtension = path.extname(req.file.originalname).toLowerCase();
    const baseName = path.basename(req.file.originalname, fileExtension);
    const blobName = `${id}_${version}_${Date.now()}${fileExtension}`;

    // Determine content type based on file extension
    const contentTypes: Record<string, string> = {
      '.cdr': 'application/cdr',
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
    };
    const contentType = contentTypes[fileExtension] || 'application/octet-stream';

    // Upload file to file storage
    const { downloadUrl, fileSize } = await uploadFile(
      req.file.buffer,
      CONTAINERS.PACKAGING,
      blobName,
      contentType
    );

    // Save file metadata to database
    const packagingFile = await prisma.packagingFile.create({
      data: {
        packagingApprovalId: id,
        fileName: req.file.originalname,
        fileUrl: downloadUrl,
        fileSize,
        version,
        notes,
        uploadedBy: req.user?.id,
      },
    });

    // Update artwork version and CDR file path in packaging approval
    await prisma.packagingApproval.update({
      where: { id },
      data: {
        artworkVersion: version,
        cdrFilePath: downloadUrl,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'PackagingFile',
      entityId: packagingFile.id,
      changes: { packagingApprovalId: id, fileName: req.file.originalname, version },
      req,
    });

    res.status(201).json({
      success: true,
      data: packagingFile,
      message: 'File uploaded successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/packaging/:id/approve
// ============================================
export const approvePackagingApproval = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid packaging approval id' });
      return;
    }

    const validation = approvePackagingSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: validation.error.errors,
      });
      return;
    }

    const { notes } = validation.data;

    const approvedPackaging = await prisma.$transaction(async (tx) => {
      const packagingApproval = await tx.packagingApproval.findUnique({
        where: { id },
        include: {
          batch: true,
        },
      });

      if (!packagingApproval) {
        throw new PackagingValidationError('Packaging approval not found');
      }

      // Atomically count active files inside the transaction to prevent TOCTOU
      const activeFileCount = await tx.packagingFile.count({
        where: { packagingApprovalId: id, deletedAt: null },
      });

      if (activeFileCount === 0) {
        throw new PackagingValidationError('Cannot approve without uploading any files');
      }

      return tx.packagingApproval.update({
        where: { id },
        data: {
          status: 'FINAL_APPROVED',
          approvedBy: req.user?.id,
          approvedAt: new Date(),
          notes: notes || undefined,
        },
        include: {
          batch: {
            select: {
              id: true,
              batchNumber: true,
              formulation: {
                select: {
                  name: true,
                },
              },
            },
          },
          files: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'PackagingApproval',
      entityId: id,
      changes: { status: 'FINAL_APPROVED', notes },
      req,
    });

    res.json({
      success: true,
      data: approvedPackaging,
      message: 'Packaging approval finalized successfully',
    });
  } catch (error) {
    if (error instanceof PackagingValidationError) {
      const status = error.message === 'Packaging approval not found' ? 404 : 400;
      res.status(status).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
};

// ============================================
// GET /api/packaging/:id/files
// ============================================
export const getPackagingFiles = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid packaging approval id' });
      return;
    }

    const packagingApproval = await prisma.packagingApproval.findUnique({
      where: { id },
    });

    if (!packagingApproval) {
      res.status(404).json({ success: false, error: 'Packaging approval not found' });
      return;
    }

    const files = await prisma.packagingFile.findMany({
      where: { packagingApprovalId: id, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    const filesWithSasUrls = await Promise.all(
      files.map(async (file) => {
        const blobName = file.fileUrl.split('/').pop() || '';
        const sasUrl = blobName
          ? await generateSecureUrl(CONTAINERS.PACKAGING, blobName, 720, 'inline')
          : file.fileUrl;
        return { ...file, fileUrl: sasUrl };
      })
    );

    res.json({ success: true, data: filesWithSasUrls });
  } catch (error) {
    next(error);
  }
};

// ============================================
// DELETE /api/packaging/files/:fileId
// ============================================
export const deletePackagingFile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const fileId = getParamString(req.params.fileId);
    if (!fileId) {
      res.status(400).json({ success: false, error: 'Invalid file id' });
      return;
    }

    const userRole = req.user!.role;
    const isAdmin = userRole === 'ADMIN';

    // Load file + parent status + active sibling count in one query
    const file = await prisma.packagingFile.findUnique({
      where: { id: fileId },
      include: {
        packagingApproval: {
          select: {
            id: true,
            status: true,
            _count: {
              select: { files: { where: { deletedAt: null } } },
            },
          },
        },
      },
    });

    if (!file) {
      res.status(404).json({ success: false, error: 'File not found' });
      return;
    }

    if (file.deletedAt) {
      res.status(410).json({ success: false, error: 'File has already been deleted' });
      return;
    }

    const parentStatus = file.packagingApproval.status as PackagingStatus;
    const activeFileCount = file.packagingApproval._count.files;

    // ── Status-based access rules ────────────────────────────────────────────
    // UNDER_REVIEW / APPROVED / FINAL_APPROVED: immutable — no one can delete
    if (['UNDER_REVIEW', 'APPROVED', 'FINAL_APPROVED'].includes(parentStatus)) {
      res.status(403).json({
        success: false,
        error: `Files cannot be deleted when the packaging record is ${parentStatus.replace(/_/g, ' ').toLowerCase()}. The artwork is locked for review or compliance.`,
      });
      return;
    }

    // ARTWORK_SUBMITTED / REJECTED: ADMIN only
    if (['ARTWORK_SUBMITTED', 'REJECTED'].includes(parentStatus) && !isAdmin) {
      res.status(403).json({
        success: false,
        error: 'Only an Admin can delete files after artwork has been submitted.',
      });
      return;
    }

    // ── Last-file guard ──────────────────────────────────────────────────────
    if (activeFileCount <= 1) {
      res.status(400).json({
        success: false,
        error: 'Cannot delete the only file. Upload a replacement version before deleting this one.',
      });
      return;
    }

    // ── DRAFT: hard delete (file never reviewed) ─────────────────────────────
    if (parentStatus === 'DRAFT') {
      try {
        const blobName = file.fileUrl.split('/').pop() || '';
        await deleteFile(CONTAINERS.PACKAGING, blobName);
      } catch (err) {
        logger.error({ err, fileId }, 'Failed to delete blob for packaging file (hard delete)');
      }
      await prisma.packagingFile.delete({ where: { id: fileId } });
    } else {
      // ── Non-DRAFT (ARTWORK_SUBMITTED / REJECTED, ADMIN only): soft delete ───
      await prisma.packagingFile.update({
        where: { id: fileId },
        data: { deletedAt: new Date(), deletedBy: req.user!.id },
      });
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'PackagingFile',
      entityId: fileId,
      changes: {
        fileName: file.fileName,
        version: file.version,
        packagingApprovalId: file.packagingApprovalId,
        parentStatus,
        deleteType: parentStatus === 'DRAFT' ? 'hard' : 'soft',
      },
      req,
    });

    res.json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// ============================================
// DELETE /api/packaging/:id
// ============================================
export const deletePackagingApproval = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParamString(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid packaging approval id' });
      return;
    }

    const packagingApproval = await prisma.packagingApproval.findUnique({
      where: { id },
      // Include ALL files (including soft-deleted) to clean up blobs
      include: { files: true },
    });

    if (!packagingApproval) {
      res.status(404).json({
        success: false,
        error: 'Packaging approval not found',
      });
      return;
    }

    // Only allow deleting draft packaging approvals
    if (packagingApproval.status !== 'DRAFT') {
      res.status(400).json({
        success: false,
        error: 'Only draft packaging approvals can be deleted',
      });
      return;
    }

    // Delete all associated files from file storage
    for (const file of packagingApproval.files) {
      try {
        const blobName = file.fileUrl.split('/').pop() || '';
        await deleteFile(CONTAINERS.PACKAGING, blobName);
      } catch (error) {
        logger.error({ err: error, fileId: file.id }, 'Failed to delete packaging file from blob storage');
      }
    }

    // Delete database record
    await prisma.packagingApproval.delete({
      where: { id },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'PackagingApproval',
      entityId: id,
      req,
    });

    res.json({
      success: true,
      message: 'Packaging approval deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
