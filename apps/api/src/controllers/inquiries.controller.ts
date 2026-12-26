import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { getNextNumber } from '../utils/number-generator';
import { parsePagination } from '../utils/pagination';

// Terminal statuses cannot be transitioned away from; CONFIRMED cannot go backward
const VALID_TRANSITIONS: Record<string, string[]> = {
  NEW: ['CONTACTED', 'QUOTATION_SENT', 'NEGOTIATING', 'CONFIRMED', 'CLOSED_WON', 'CLOSED_LOST'],
  CONTACTED: ['QUOTATION_SENT', 'NEGOTIATING', 'CONFIRMED', 'CLOSED_WON', 'CLOSED_LOST'],
  QUOTATION_SENT: ['NEGOTIATING', 'CONFIRMED', 'CLOSED_WON', 'CLOSED_LOST'],
  NEGOTIATING: ['QUOTATION_SENT', 'CONFIRMED', 'CLOSED_WON', 'CLOSED_LOST'],
  CONFIRMED: ['CLOSED_WON', 'CLOSED_LOST'],
  CLOSED_WON: [],
  CLOSED_LOST: [],
};

// Statuses that cannot be deleted
const NON_DELETABLE_STATUSES = ['CONFIRMED', 'CLOSED_WON', 'CLOSED_LOST'];

// ============================================
// GET /api/inquiries
// ============================================
export const getInquiries = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const status = req.query.status as string | undefined;
    const customerId = req.query.customerId as string | undefined;
    const search = req.query.search as string | undefined;
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.InquiryWhereInput = {};

    if (status) {
      where.status = status as Prisma.InquiryWhereInput['status'];
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (search) {
      where.OR = [
        { inquiryNumber: { contains: search, mode: 'insensitive' } },
        { subject: { contains: search, mode: 'insensitive' } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [inquiries, total] = await Promise.all([
      prisma.inquiry.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              contactPerson: true,
              email: true,
            },
          },
          _count: {
            select: {
              items: true,
              followUps: true,
            },
          },
        },
      }),
      prisma.inquiry.count({ where }),
    ]);

    res.json({
      success: true,
      data: inquiries,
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
// POST /api/inquiries
// ============================================
export const createInquiry = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { customerId, subject, description, status = 'NEW', priority, source, expectedDate, items } = req.body;

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, isActive: true },
    });
    if (!customer || !customer.isActive) {
      res.status(404).json({ success: false, error: 'Customer not found or inactive' });
      return;
    }

    const inquiry = await prisma.$transaction(async (tx) => {
      const inquiryNumber = await getNextNumber('INQ', new Date());

      const newInquiry = await tx.inquiry.create({
        data: {
          customerId,
          inquiryNumber,
          subject,
          description,
          status,
          ...(priority !== undefined && { priority }),
          ...(source !== undefined && { source }),
          ...(expectedDate !== undefined && { expectedDate: expectedDate ? new Date(expectedDate) : null }),
        },
      });

      if (items && items.length > 0) {
        await tx.inquiryItem.createMany({
          data: items.map((item: { productName: string; quantity: number; unit: string; estimatedPrice?: number; targetPrice?: number; remarks?: string; notes?: string }) => ({
            inquiryId: newInquiry.id,
            productName: item.productName,
            quantity: item.quantity,
            unit: item.unit,
            targetPrice: item.estimatedPrice ?? item.targetPrice ?? undefined,
            notes: item.remarks ?? item.notes ?? undefined,
          })),
        });

        const createdItems = await tx.inquiryItem.findMany({
          where: { inquiryId: newInquiry.id },
        });

        return { ...newInquiry, items: createdItems };
      }

      return newInquiry;
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Inquiry',
      entityId: inquiry.id,
      changes: { inquiryNumber: inquiry.inquiryNumber, customerId, subject, status },
      req,
    });

    res.status(201).json({
      success: true,
      data: inquiry,
      message: 'Inquiry created successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/inquiries/:id
// ============================================
export const getInquiry = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid inquiry id' });
      return;
    }

    // Quotations are large nested data — only load on explicit request
    const includeQuotations = req.query.include === 'quotations';

    const inquiry = await prisma.inquiry.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            contactPerson: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            state: true,
          },
        },
        items: true,
        followUps: {
          orderBy: { createdAt: 'desc' },
        },
        ...(includeQuotations && {
          quotations: {
            include: {
              items: true,
            },
          },
        }),
      },
    });

    if (!inquiry) {
      res.status(404).json({
        success: false,
        error: 'Inquiry not found',
      });
      return;
    }

    res.json({
      success: true,
      data: inquiry,
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/inquiries/:id
// ============================================
export const updateInquiry = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid inquiry id' });
      return;
    }

    const existing = await prisma.inquiry.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Inquiry not found' });
      return;
    }

    const { customerId, subject, description, priority, source, expectedDate } = req.body;

    // Only include fields that were explicitly provided.
    // Status changes must go through PUT /:id/status to enforce VALID_TRANSITIONS.
    const updateData: Prisma.InquiryUpdateInput = {};
    if (customerId !== undefined) updateData.customer = { connect: { id: customerId } };
    if (subject !== undefined) updateData.subject = subject;
    if (description !== undefined) updateData.description = description;
    if (priority !== undefined) updateData.priority = priority;
    if (source !== undefined) updateData.source = source;
    if (expectedDate !== undefined) updateData.expectedDate = expectedDate ? new Date(expectedDate) : null;

    const inquiry = await prisma.inquiry.update({
      where: { id },
      data: updateData,
      include: {
        items: true,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Inquiry',
      entityId: id,
      changes: { customerId, subject, description },
      req,
    });

    res.json({
      success: true,
      data: inquiry,
      message: 'Inquiry updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// DELETE /api/inquiries/:id
// ============================================
export const deleteInquiry = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid inquiry id' });
      return;
    }

    const existing = await prisma.inquiry.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Inquiry not found' });
      return;
    }

    if (NON_DELETABLE_STATUSES.includes(existing.status as string)) {
      res.status(400).json({
        success: false,
        error: `Cannot delete an inquiry with status ${existing.status}`,
      });
      return;
    }

    await prisma.inquiry.delete({ where: { id } });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Inquiry',
      entityId: id,
      changes: { inquiryNumber: existing.inquiryNumber, status: existing.status },
      req,
    });

    res.json({
      success: true,
      message: 'Inquiry deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/inquiries/:id/status
// ============================================
export const updateInquiryStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid inquiry id' });
      return;
    }
    const { status, notes, followUpDate, followUpType } = req.body;

    const existing = await prisma.inquiry.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Inquiry not found' });
      return;
    }

    const allowed = VALID_TRANSITIONS[existing.status as string] ?? [];
    if (!allowed.includes(status as string)) {
      res.status(400).json({
        success: false,
        error: `Cannot transition from ${existing.status} to ${status}`,
      });
      return;
    }

    const inquiry = await prisma.$transaction(async (tx) => {
      await tx.inquiry.update({
        where: { id },
        data: { status },
      });

      if (notes) {
        await tx.followUp.create({
          data: {
            inquiryId: id,
            date: followUpDate ? new Date(followUpDate) : new Date(),
            type: followUpType || 'STATUS_UPDATE',
            notes,
            createdBy: req.user?.id,
          },
        });
      }

      return tx.inquiry.findUnique({
        where: { id },
        include: { items: true },
      });
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'STATUS_CHANGE',
      entity: 'Inquiry',
      entityId: id,
      changes: { from: existing.status, to: status },
      req,
    });

    if (!inquiry) {
      res.status(404).json({ success: false, error: 'Inquiry not found' });
      return;
    }

    res.json({
      success: true,
      data: inquiry,
      message: 'Inquiry status updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// POST /api/inquiries/:id/items
// ============================================
export const addInquiryItem = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid inquiry id' });
      return;
    }
    const { productId, productName: rawProductName, quantity, unit, estimatedPrice, targetPrice, remarks, notes } = req.body;

    const inquiry = await prisma.inquiry.findUnique({ where: { id } });
    if (!inquiry) {
      res.status(404).json({ success: false, error: 'Inquiry not found' });
      return;
    }

    let resolvedProductName = rawProductName;
    if (productId) {
      const product = await prisma.product.findUnique({ where: { id: productId }, select: { name: true } });
      if (product) resolvedProductName = product.name;
    }

    const item = await prisma.inquiryItem.create({
      data: {
        inquiryId: id,
        productId: productId ?? null,
        productName: resolvedProductName,
        quantity,
        unit,
        targetPrice: estimatedPrice ?? targetPrice ?? undefined,
        notes: remarks ?? notes ?? undefined,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'InquiryItem',
      entityId: item.id,
      changes: { inquiryId: id, productName: resolvedProductName },
      req,
    });

    res.status(201).json({
      success: true,
      data: item,
      message: 'Item added to inquiry successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/inquiries/:id/follow-ups
// ============================================
export const getFollowUps = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid inquiry id' });
      return;
    }

    const inquiry = await prisma.inquiry.findUnique({ where: { id }, select: { id: true } });
    if (!inquiry) {
      res.status(404).json({ success: false, error: 'Inquiry not found' });
      return;
    }

    const followUps = await prisma.followUp.findMany({
      where: { inquiryId: id },
      orderBy: { date: 'desc' },
    });

    res.json({ success: true, data: followUps });
  } catch (error) {
    next(error);
  }
};

// ============================================
// POST /api/inquiries/:id/follow-ups
// ============================================
export const createFollowUp = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid inquiry id' });
      return;
    }

    const inquiry = await prisma.inquiry.findUnique({ where: { id }, select: { id: true } });
    if (!inquiry) {
      res.status(404).json({ success: false, error: 'Inquiry not found' });
      return;
    }

    const { date, type, notes, completed } = req.body;

    const followUp = await prisma.followUp.create({
      data: {
        inquiryId: id,
        date: date ? new Date(date) : new Date(),
        type: type ?? null,
        notes: notes ?? null,
        completed: completed ?? false,
        createdBy: req.user?.id,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'FollowUp',
      entityId: followUp.id,
      changes: { inquiryId: id, type, notes },
      req,
    });

    res.status(201).json({
      success: true,
      data: followUp,
      message: 'Follow-up created successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/follow-ups/:id
// ============================================
export const updateFollowUp = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid follow-up id' });
      return;
    }

    const existing = await prisma.followUp.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Follow-up not found' });
      return;
    }

    const { date, type, notes, completed } = req.body;

    const updateData: Record<string, unknown> = {};
    if (date !== undefined) updateData.date = new Date(date);
    if (type !== undefined) updateData.type = type;
    if (notes !== undefined) updateData.notes = notes;
    if (completed !== undefined) updateData.completed = completed;

    const followUp = await prisma.followUp.update({
      where: { id },
      data: updateData,
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'FollowUp',
      entityId: id,
      changes: updateData,
      req,
    });

    res.json({
      success: true,
      data: followUp,
      message: 'Follow-up updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// DELETE /api/follow-ups/:id
// ============================================
export const deleteFollowUp = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid follow-up id' });
      return;
    }

    const existing = await prisma.followUp.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, error: 'Follow-up not found' });
      return;
    }

    await prisma.followUp.delete({ where: { id } });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'FollowUp',
      entityId: id,
      changes: { inquiryId: existing.inquiryId, type: existing.type },
      req,
    });

    res.json({
      success: true,
      message: 'Follow-up deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// PUT /api/inquiries/:id/items/:itemId
// ============================================
export const updateInquiryItem = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const itemId = typeof req.params.itemId === 'string' ? req.params.itemId : '';
    if (!id || !itemId) {
      res.status(400).json({ success: false, error: 'Invalid inquiry or item id' });
      return;
    }
    const { productId, productName: rawProductName, quantity, unit, estimatedPrice, targetPrice, remarks, notes } = req.body;

    const existingItem = await prisma.inquiryItem.findFirst({
      where: { id: itemId, inquiryId: id },
    });

    if (!existingItem) {
      res.status(404).json({ success: false, error: 'Item not found in this inquiry' });
      return;
    }

    // Only update fields that were explicitly provided — prevents overwriting with undefined
    let resolvedProductName = rawProductName;
    if (productId) {
      const product = await prisma.product.findUnique({ where: { id: productId }, select: { name: true } });
      if (product) resolvedProductName = product.name;
    }

    const updateData: Prisma.InquiryItemUpdateInput = {};
    if (productId !== undefined) updateData.product = productId ? { connect: { id: productId } } : { disconnect: true };
    if (resolvedProductName !== undefined) updateData.productName = resolvedProductName;
    if (quantity !== undefined) updateData.quantity = quantity;
    if (unit !== undefined) updateData.unit = unit;
    const priceValue = estimatedPrice ?? targetPrice;
    if (priceValue !== undefined) updateData.targetPrice = priceValue;
    const notesValue = remarks ?? notes;
    if (notesValue !== undefined) updateData.notes = notesValue;

    const item = await prisma.inquiryItem.update({
      where: { id: itemId },
      data: updateData,
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'InquiryItem',
      entityId: itemId,
      changes: { inquiryId: id, ...updateData as Record<string, unknown> },
      req,
    });

    res.json({
      success: true,
      data: item,
      message: 'Inquiry item updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// DELETE /api/inquiries/:id/items/:itemId
// ============================================
export const deleteInquiryItem = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const itemId = typeof req.params.itemId === 'string' ? req.params.itemId : '';
    if (!id || !itemId) {
      res.status(400).json({ success: false, error: 'Invalid inquiry or item id' });
      return;
    }

    const existingItem = await prisma.inquiryItem.findFirst({
      where: { id: itemId, inquiryId: id },
    });

    if (!existingItem) {
      res.status(404).json({ success: false, error: 'Item not found in this inquiry' });
      return;
    }

    await prisma.inquiryItem.delete({ where: { id: itemId } });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'InquiryItem',
      entityId: itemId,
      changes: { inquiryId: id, productName: existingItem.productName },
      req,
    });

    res.json({
      success: true,
      message: 'Item removed from inquiry successfully',
    });
  } catch (error) {
    next(error);
  }
};
