import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import type { DocumentType } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import {
  uploadFile,
  deleteFile,
  generateSecureUrl,
  CONTAINERS,
} from '../services/storage';
import { createUploadMiddleware } from '../utils/upload-factory';
import { verifyMagicBytes } from '../utils/file-validation';
import { parsePagination } from '../utils/pagination';
import { EXPIRING_DOCUMENTS_LIMIT } from '../utils/constants';

const DOCUMENT_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/tiff',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export const upload = createUploadMiddleware(DOCUMENT_MIMES, 10);

export const getDocuments = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { type = '', supplierId = '', customerId = '', batchId = '', tags = '' } = req.query;
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.DocumentWhereInput = {};

    if (type) {
      where.type = type as DocumentType;
    }

    if (supplierId) {
      where.supplierId = supplierId as string;
    }

    if (customerId) {
      where.customerId = customerId as string;
    }

    if (batchId) {
      where.batchId = batchId as string;
    }

    if (tags && typeof tags === 'string') {
      where.tags = {
        hasSome: tags.split(',').map((tag: string) => tag.trim()),
      };
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
            },
          },
          batch: {
            select: {
              id: true,
              batchNumber: true,
            },
          },
        },
      }),
      prisma.document.count({ where }),
    ]);

    res.json({
      success: true,
      data: documents,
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

export const uploadDocument = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Multer populates req.file and req.body
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: 'No file uploaded',
      });
      return;
    }

    const {
      name,
      type,
      category,
      supplierId,
      customerId,
      batchId,
      tags,
      description,
      isPublic,
      expiresAt,
    } = req.body;

    // Generate unique blob name
    const fileExtension = req.file.originalname.split('.').pop() || 'pdf';
    const blobName = `doc-${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExtension}`;

    // Verify magic bytes match the claimed MIME type
    if (!verifyMagicBytes(req.file.buffer, req.file.mimetype)) {
      res.status(400).json({
        success: false,
        error: `File content does not match claimed MIME type: ${req.file.mimetype}`,
      });
      return;
    }

    // Validate FK references exist and are active before uploading
    if (supplierId) {
      const supplier = await prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true, isActive: true } });
      if (!supplier || !supplier.isActive) {
        res.status(400).json({ success: false, error: `Supplier with id '${supplierId}' not found or inactive` });
        return;
      }
    }
    if (customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { id: true, isActive: true } });
      if (!customer || !customer.isActive) {
        res.status(400).json({ success: false, error: `Customer with id '${customerId}' not found or inactive` });
        return;
      }
    }
    if (batchId) {
      const batch = await prisma.batchRecord.findUnique({ where: { id: batchId }, select: { id: true } });
      if (!batch) {
        res.status(400).json({ success: false, error: `Batch with id '${batchId}' not found` });
        return;
      }
    }

    // Upload to file storage
    const uploadResult = await uploadFile(
      req.file.buffer,
      CONTAINERS.DOCS,
      blobName,
      req.file.mimetype
    );

    // Create document record in database
    const document = await prisma.document.create({
      data: {
        name: name || req.file.originalname,
        type: type || 'SUPPLIER',
        category: category || undefined,
        fileUrl: uploadResult.downloadUrl,
        fileSize: uploadResult.fileSize,
        mimeType: req.file.mimetype,
        supplierId: supplierId || null,
        customerId: customerId || null,
        batchId: batchId || null,
        uploadedBy: req.user?.id,
        tags: tags ? (typeof tags === 'string' ? tags.split(',') : tags) : [],
        description: description || undefined,
        isPublic: isPublic === 'true' || isPublic === true,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
          },
        },
        batch: {
          select: {
            id: true,
            batchNumber: true,
          },
        },
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Document',
      entityId: document.id,
      changes: { name: document.name, type: document.type, supplierId: document.supplierId, customerId: document.customerId },
      req,
    });

    res.status(201).json({
      success: true,
      data: document,
      message: 'Document uploaded successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getDocument = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid document id' });
      return;
    }

    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        batch: {
          select: {
            id: true,
            batchNumber: true,
          },
        },
      },
    });

    if (!document) {
      res.status(404).json({
        success: false,
        error: 'Document not found',
      });
      return;
    }

    // Generate secure URL for the document (SAS only on detail view)
    const blobName = (() => { try { return new URL(document.fileUrl).pathname.split('/').pop(); } catch { return document.fileUrl.split('/').pop(); } })();
    const secureFileUrl = blobName
      ? await generateSecureUrl(CONTAINERS.DOCS, blobName, 1, 'inline')
      : document.fileUrl;

    res.json({
      success: true,
      data: {
        ...document,
        fileUrl: secureFileUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateDocument = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid document id' });
      return;
    }

    // Whitelist allowed fields for update
    const allowedFields = [
      'name',
      'type',
      'category',
      'tags',
      'description',
      'isPublic',
      'expiresAt',
      'supplierId',
      'customerId',
      'batchId',
    ];

    const updateData: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updateData[field] = req.body[field];
      }
    }

    // Handle tags array
    if (updateData.tags && typeof updateData.tags === 'string') {
      updateData.tags = updateData.tags.split(',').map((t: string) => t.trim());
    }

    // Handle expiresAt date
    if (updateData.expiresAt && typeof updateData.expiresAt === 'string') {
      updateData.expiresAt = new Date(updateData.expiresAt);
    }

    const document = await prisma.document.update({
      where: { id },
      data: updateData as Prisma.DocumentUpdateInput,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
          },
        },
        batch: {
          select: {
            id: true,
            batchNumber: true,
          },
        },
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Document',
      entityId: id,
      changes: updateData,
      req,
    });

    res.json({
      success: true,
      data: document,
      message: 'Document updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const deleteDocument = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid document id' });
      return;
    }

    // Get document to extract blob name
    const document = await prisma.document.findUnique({
      where: { id },
    });

    if (!document) {
      res.status(404).json({
        success: false,
        error: 'Document not found',
      });
      return;
    }

    // Extract blob name from file URL
    const blobName = (() => { try { return new URL(document.fileUrl).pathname.split('/').pop(); } catch { return document.fileUrl.split('/').pop(); } })();

    // Delete from file storage
    if (blobName) {
      await deleteFile(CONTAINERS.DOCS, blobName);
    }

    // Delete database record
    await prisma.document.delete({
      where: { id },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Document',
      entityId: id,
      changes: { name: document.name, type: document.type },
      req,
    });

    res.json({
      success: true,
      message: 'Document deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getExpiringDocuments = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { days = '30' } = req.query;
    const thresholdDate = new Date();
    thresholdDate.setDate(thresholdDate.getDate() + parseInt(days as string));

    // Get documents expiring within the specified days (capped at 100)
    const expiringDocuments = await prisma.document.findMany({
      where: {
        AND: [
          { expiresAt: { lte: thresholdDate } },
          { expiresAt: { gte: new Date() } }, // Only future expirations
        ],
      },
      orderBy: { expiresAt: 'asc' },
      take: EXPIRING_DOCUMENTS_LIMIT,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Calculate days until expiration (no SAS URL generation — use permanent URLs in list)
    const now = new Date();
    const documentsWithExpiry = expiringDocuments.map((doc) => {
      const expiresAt = doc.expiresAt!;
      const diffTime = expiresAt.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return { ...doc, daysUntilExpiry: diffDays, isExpired: diffDays < 0 };
    });

    res.json({
      success: true,
      data: documentsWithExpiry,
      meta: {
        count: documentsWithExpiry.length,
        thresholdDays: parseInt(days as string),
      },
    });
  } catch (error) {
    next(error);
  }
};
