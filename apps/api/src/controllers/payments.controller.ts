import { Response } from 'express';
import logger from '../utils/logger';
import { AuthRequest } from '../middleware/auth';
import { prisma } from '@repo/database';
import { Prisma } from '@repo/database';
import { getNextNumber, getFinancialYear } from '../utils/number-generator';
import { parsePagination } from '../utils/pagination';
import { createAuditLog } from '../utils/audit';

class PaymentExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentExceededError';
  }
}

class PaymentNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentNotFoundError';
  }
}

// ============================================================================
// LIST PAYMENTS
// ============================================================================

export async function getPayments(req: AuthRequest, res: Response): Promise<void> {
  try {
    const {
      type,
      entityType,
      entityId,
      customerId,
      supplierId,
      invoiceId,
      purchaseOrderId,
      startDate,
      endDate,
      search,
    } = req.query;

    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.PaymentWhereInput = {};

    if (type) where.type = type as 'RECEIPT' | 'PAYMENT';
    if (entityType) where.entityType = entityType as 'CUSTOMER' | 'SUPPLIER';
    if (entityId) where.entityId = entityId as string;
    if (customerId) where.customerId = customerId as string;
    if (supplierId) where.supplierId = supplierId as string;
    if (invoiceId) where.invoiceId = invoiceId as string;
    if (purchaseOrderId) where.purchaseOrderId = purchaseOrderId as string;

    if (search) {
      where.OR = [
        { paymentNumber: { contains: search as string } },
        { referenceNumber: { contains: search as string } },
        { customer: { name: { contains: search as string } } },
        { supplier: { name: { contains: search as string } } },
      ];
    }

    if (startDate || endDate) {
      where.paymentDate = {};
      if (startDate) where.paymentDate.gte = new Date(startDate as string);
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        where.paymentDate.lte = end;
      }
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip,
        take,
        orderBy: { paymentDate: 'desc' },
        include: {
          customer: { select: { id: true, name: true } },
          supplier: { select: { id: true, name: true } },
          invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, paidAmount: true } },
          purchaseOrder: { select: { id: true, poNumber: true, totalValue: true, paidAmount: true } },
        },
      }),
      prisma.payment.count({ where }),
    ]);

    res.json({
      success: true,
      data: payments,
      meta: {
        page,
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    logger.error({ err: error }, 'getPayments error');
    res.status(500).json({ success: false, error: 'Failed to fetch payments' });
  }
}

// ============================================================================
// CREATE PAYMENT
// ============================================================================

export async function createPayment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const {
      type,
      entityType,
      entityId,
      amount,
      paymentDate,
      paymentMethod,
      referenceNumber,
      notes,
      invoiceId,
      purchaseOrderId,
    } = req.body;

    const customerId = entityType === 'CUSTOMER' ? entityId : undefined;
    const supplierId = entityType === 'SUPPLIER' ? entityId : undefined;

    if (amount <= 0) {
      res.status(400).json({ success: false, error: 'Payment amount must be greater than zero' });
      return;
    }

    if (entityType === 'CUSTOMER') {
      const customer = await prisma.customer.findUnique({ where: { id: entityId } });
      if (!customer) {
        res.status(404).json({ success: false, error: 'Customer not found' });
        return;
      }
    } else {
      const supplier = await prisma.supplier.findUnique({ where: { id: entityId } });
      if (!supplier) {
        res.status(404).json({ success: false, error: 'Supplier not found' });
        return;
      }
    }

    const paymentRefDate = paymentDate ? new Date(paymentDate) : new Date();
    const paymentNumber = await getNextNumber('PAY', paymentRefDate);

    const payment = await prisma.$transaction(async (tx) => {
      if (invoiceId) {
        const invoice = await tx.invoice.findUnique({
          where: { id: invoiceId },
          select: { totalAmount: true, paidAmount: true },
        });
        if (!invoice) throw new PaymentNotFoundError('Invoice not found');

        const outstanding = invoice.totalAmount - invoice.paidAmount;
        if (amount > outstanding + 0.01) {
          throw new PaymentExceededError(
            `Payment amount (${amount}) exceeds outstanding balance (${outstanding.toFixed(2)})`
          );
        }

        const updateResult = await tx.invoice.updateMany({
          where: {
            id: invoiceId,
            paidAmount: { equals: invoice.paidAmount },
          },
          data: { paidAmount: { increment: amount } },
        });
        if (updateResult.count === 0) {
          throw new PaymentExceededError(
            'Another payment was recorded for this invoice concurrently. Please refresh and try again.'
          );
        }
      }

      if (purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({
          where: { id: purchaseOrderId },
          select: { totalValue: true, subtotal: true, paidAmount: true },
        });
        if (!po) throw new PaymentNotFoundError('Purchase Order not found');

        const poTotal = po.totalValue ?? po.subtotal;
        const outstanding = poTotal - po.paidAmount;
        if (amount > outstanding + 0.01) {
          throw new PaymentExceededError(
            `Payment amount (${amount}) exceeds PO outstanding balance (${outstanding.toFixed(2)})`
          );
        }

        const updateResult = await tx.purchaseOrder.updateMany({
          where: {
            id: purchaseOrderId,
            paidAmount: { equals: po.paidAmount },
          },
          data: { paidAmount: { increment: amount } },
        });
        if (updateResult.count === 0) {
          throw new PaymentExceededError(
            'Another payment was recorded for this PO concurrently. Please refresh and try again.'
          );
        }
      }

      const created = await tx.payment.create({
        data: {
          paymentNumber,
          type,
          entityType,
          entityId,
          amount,
          paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
          paymentMethod: paymentMethod ?? null,
          referenceNumber: referenceNumber ?? null,
          notes: notes ?? null,
          customerId: customerId ?? null,
          supplierId: supplierId ?? null,
          invoiceId: invoiceId ?? null,
          purchaseOrderId: purchaseOrderId ?? null,
        },
        include: {
          customer: { select: { id: true, name: true } },
          supplier: { select: { id: true, name: true } },
          invoice: { select: { id: true, invoiceNumber: true } },
          purchaseOrder: { select: { id: true, poNumber: true } },
        },
      });

      return created;
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Payment',
      entityId: payment.id,
      changes: { paymentNumber, type, entityType, amount, invoiceId, purchaseOrderId },
      req,
    });

    res.status(201).json({ success: true, data: payment });
  } catch (error) {
    if (error instanceof PaymentNotFoundError) {
      res.status(404).json({ success: false, error: error.message });
      return;
    }
    if (error instanceof PaymentExceededError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    logger.error({ err: error }, 'createPayment error');
    res.status(500).json({ success: false, error: 'Failed to create payment' });
  }
}

// ============================================================================
// CREATE BATCH PAYMENT (atomic multi-invoice / multi-PO)
// ============================================================================

export async function createBatchPayment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const {
      type,
      entityType,
      entityId,
      paymentDate,
      paymentMethod,
      referenceNumber,
      notes,
      allocations,
    } = req.body;

    const customerId = entityType === 'CUSTOMER' ? entityId : undefined;
    const supplierId = entityType === 'SUPPLIER' ? entityId : undefined;

    if (entityType === 'CUSTOMER') {
      const customer = await prisma.customer.findUnique({ where: { id: entityId } });
      if (!customer) {
        res.status(404).json({ success: false, error: 'Customer not found' });
        return;
      }
    } else {
      const supplier = await prisma.supplier.findUnique({ where: { id: entityId } });
      if (!supplier) {
        res.status(404).json({ success: false, error: 'Supplier not found' });
        return;
      }
    }

    const payments = await prisma.$transaction(async (tx) => {
      const batchRefDate = paymentDate ? new Date(paymentDate) : new Date();
      const created: any[] = [];

      for (const allocation of allocations) {
        const { amount, invoiceId, purchaseOrderId } = allocation;

        if (amount <= 0) {
          throw new PaymentExceededError('Each allocation amount must be greater than zero');
        }

        if (invoiceId) {
          const invoice = await tx.invoice.findUnique({
            where: { id: invoiceId },
            select: { totalAmount: true, paidAmount: true },
          });
          if (!invoice) throw new PaymentNotFoundError(`Invoice not found`);

          const outstanding = invoice.totalAmount - invoice.paidAmount;
          if (amount > outstanding + 0.01) {
            throw new PaymentExceededError(
              `Payment amount (${amount}) exceeds outstanding balance (${outstanding.toFixed(2)})`
            );
          }

          const updateResult = await tx.invoice.updateMany({
            where: {
              id: invoiceId,
              paidAmount: { equals: invoice.paidAmount },
            },
            data: { paidAmount: { increment: amount } },
          });
          if (updateResult.count === 0) {
            throw new PaymentExceededError(
              'Another payment was recorded for this invoice concurrently. Please refresh and try again.'
            );
          }
        }

        if (purchaseOrderId) {
          const po = await tx.purchaseOrder.findUnique({
            where: { id: purchaseOrderId },
            select: { totalValue: true, subtotal: true, paidAmount: true },
          });
          if (!po) throw new PaymentNotFoundError('Purchase Order not found');

          const poTotal = po.totalValue ?? po.subtotal;
          const outstanding = poTotal - po.paidAmount;
          if (amount > outstanding + 0.01) {
            throw new PaymentExceededError(
              `Payment amount (${amount}) exceeds PO outstanding balance (${outstanding.toFixed(2)})`
            );
          }

          const updateResult = await tx.purchaseOrder.updateMany({
            where: {
              id: purchaseOrderId,
              paidAmount: { equals: po.paidAmount },
            },
            data: { paidAmount: { increment: amount } },
          });
          if (updateResult.count === 0) {
            throw new PaymentExceededError(
              'Another payment was recorded for this PO concurrently. Please refresh and try again.'
            );
          }
        }

        const paymentNumber = await getNextNumber('PAY', batchRefDate);

        const payment = await tx.payment.create({
          data: {
            paymentNumber,
            type,
            entityType,
            entityId,
            amount,
            paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
            paymentMethod: paymentMethod ?? null,
            referenceNumber: referenceNumber ?? null,
            notes: notes ?? null,
            customerId: customerId ?? null,
            supplierId: supplierId ?? null,
            invoiceId: invoiceId ?? null,
            purchaseOrderId: purchaseOrderId ?? null,
          },
          include: {
            customer: { select: { id: true, name: true } },
            supplier: { select: { id: true, name: true } },
            invoice: { select: { id: true, invoiceNumber: true } },
            purchaseOrder: { select: { id: true, poNumber: true } },
          },
        });

        created.push(payment);
      }

      return created;
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Payment',
      entityId: payments[0].id,
      changes: {
        type,
        entityType,
        entityId,
        count: payments.length,
        total: payments.reduce((s: number, p: any) => s + p.amount, 0),
        paymentIds: payments.map((p: any) => p.id),
      },
      req,
    });

    res.status(201).json({ success: true, data: payments });
  } catch (error) {
    if (error instanceof PaymentNotFoundError) {
      res.status(404).json({ success: false, error: error.message });
      return;
    }
    if (error instanceof PaymentExceededError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    logger.error({ err: error }, 'createBatchPayment error');
    res.status(500).json({ success: false, error: 'Failed to create payments' });
  }
}

// ============================================================================
// GET SINGLE PAYMENT
// ============================================================================

export async function getPayment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';

    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, name: true, email: true, phone: true } },
        supplier: { select: { id: true, name: true, email: true, phone: true } },
        invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, paidAmount: true, dueDate: true } },
        purchaseOrder: { select: { id: true, poNumber: true, totalValue: true, paidAmount: true } },
      },
    });

    if (!payment) {
      res.status(404).json({ success: false, error: 'Payment not found' });
      return;
    }

    res.json({ success: true, data: payment });
  } catch (error) {
    logger.error({ err: error }, 'getPayment error');
    res.status(500).json({ success: false, error: 'Failed to fetch payment' });
  }
}

// ============================================================================
// UPDATE PAYMENT
// ============================================================================

export async function updatePayment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const { amount, paymentMethod, referenceNumber, notes, paymentDate } = req.body;

    if (amount !== undefined && amount <= 0) {
      res.status(400).json({ success: false, error: 'Payment amount must be greater than zero' });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findUnique({ where: { id } });
      if (!existing) throw new PaymentNotFoundError('Payment not found');

      const delta = amount !== undefined ? amount - existing.amount : 0;

      if (delta !== 0 && existing.invoiceId) {
        const invoice = await tx.invoice.findUnique({
          where: { id: existing.invoiceId },
          select: { totalAmount: true, paidAmount: true },
        });
        if (invoice) {
          if (delta > 0) {
            const outstanding = invoice.totalAmount - invoice.paidAmount;
            if (delta > outstanding + 0.01) {
              throw new PaymentExceededError(
                `Updated amount (${amount}) exceeds invoice outstanding balance (${outstanding.toFixed(2)})`
              );
            }
          }

          const updateResult = await tx.invoice.updateMany({
            where: {
              id: existing.invoiceId,
              paidAmount: { equals: invoice.paidAmount },
            },
            data: { paidAmount: { increment: delta } },
          });
          if (updateResult.count === 0) {
            throw new PaymentExceededError(
              'Concurrent modification detected. Please refresh and try again.'
            );
          }
        }
      }

      if (delta !== 0 && existing.purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({
          where: { id: existing.purchaseOrderId },
          select: { totalValue: true, subtotal: true, paidAmount: true },
        });
        if (po) {
          const poTotal = po.totalValue ?? po.subtotal;
          if (delta > 0) {
            const outstanding = poTotal - po.paidAmount;
            if (delta > outstanding + 0.01) {
              throw new PaymentExceededError(
                `Updated amount (${amount}) exceeds PO outstanding balance (${outstanding.toFixed(2)})`
              );
            }
          }

          const updateResult = await tx.purchaseOrder.updateMany({
            where: {
              id: existing.purchaseOrderId,
              paidAmount: { equals: po.paidAmount },
            },
            data: { paidAmount: { increment: delta } },
          });
          if (updateResult.count === 0) {
            throw new PaymentExceededError(
              'Concurrent modification detected. Please refresh and try again.'
            );
          }
        }
      }

      const payment = await tx.payment.update({
        where: { id },
        data: {
          ...(amount !== undefined && { amount }),
          ...(paymentMethod !== undefined && { paymentMethod }),
          ...(referenceNumber !== undefined && { referenceNumber }),
          ...(notes !== undefined && { notes }),
          ...(paymentDate !== undefined && { paymentDate: new Date(paymentDate) }),
        },
        include: {
          customer: { select: { id: true, name: true } },
          supplier: { select: { id: true, name: true } },
          invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, paidAmount: true } },
          purchaseOrder: { select: { id: true, poNumber: true, totalValue: true, paidAmount: true } },
        },
      });

      return payment;
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Payment',
      entityId: id,
      changes: { amount, paymentMethod, referenceNumber, notes, paymentDate },
      req,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    if (error instanceof PaymentNotFoundError) {
      res.status(404).json({ success: false, error: error.message });
      return;
    }
    if (error instanceof PaymentExceededError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    logger.error({ err: error }, 'updatePayment error');
    res.status(500).json({ success: false, error: 'Failed to update payment' });
  }
}

// ============================================================================
// DELETE PAYMENT
// ============================================================================

export async function deletePayment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';

    const existing = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id } });
      if (!payment) throw new PaymentNotFoundError('Payment not found');

      // Block deletion if payment falls in a closed financial year
      const paymentFY = getFinancialYear(payment.createdAt);
      const fyRecord = await tx.fiscalYear.findUnique({ where: { year: paymentFY } });
      if (fyRecord?.isClosed) {
        throw new PaymentExceededError(
          `Cannot delete payment: financial year ${paymentFY} is closed. Re-open the FY to allow modifications.`
        );
      }

      // Verify balances before deleting to avoid inconsistent state
      if (payment.invoiceId) {
        const invoice = await tx.invoice.findUnique({
          where: { id: payment.invoiceId },
          select: { paidAmount: true },
        });
        if (!invoice || invoice.paidAmount < payment.amount - 0.01) {
          throw new PaymentExceededError('Invoice paid amount would go negative');
        }
      }

      if (payment.purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({
          where: { id: payment.purchaseOrderId },
          select: { paidAmount: true },
        });
        if (!po || po.paidAmount < payment.amount - 0.01) {
          throw new PaymentExceededError('PO paid amount would go negative');
        }
      }

      // Now safe to delete and update balances
      await tx.payment.delete({ where: { id } });

      if (payment.invoiceId) {
        const updateResult = await tx.invoice.updateMany({
          where: {
            id: payment.invoiceId,
            paidAmount: { gte: payment.amount },
          },
          data: { paidAmount: { decrement: payment.amount } },
        });
        if (updateResult.count === 0) {
          throw new PaymentExceededError(
            'Concurrent modification detected. Please refresh and try again.'
          );
        }
      }

      if (payment.purchaseOrderId) {
        const updateResult = await tx.purchaseOrder.updateMany({
          where: {
            id: payment.purchaseOrderId,
            paidAmount: { gte: payment.amount },
          },
          data: { paidAmount: { decrement: payment.amount } },
        });
        if (updateResult.count === 0) {
          throw new PaymentExceededError(
            'Concurrent modification detected. Please refresh and try again.'
          );
        }
      }

      return payment;
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Payment',
      entityId: id,
      changes: { paymentNumber: existing.paymentNumber, amount: existing.amount },
      req,
    });

    res.json({ success: true, message: 'Payment deleted' });
  } catch (error) {
    if (error instanceof PaymentNotFoundError) {
      res.status(404).json({ success: false, error: error.message });
      return;
    }
    if (error instanceof PaymentExceededError) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    logger.error({ err: error }, 'deletePayment error');
    res.status(500).json({ success: false, error: 'Failed to delete payment' });
  }
}

// ============================================================================
// CUSTOMER PAYMENT HISTORY + OUTSTANDING
// ============================================================================

export async function getCustomerPayments(req: AuthRequest, res: Response): Promise<void> {
  try {
    const customerId = typeof req.params.customerId === 'string' ? req.params.customerId : '';
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);
    const skip = (page - 1) * limit;

    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      res.status(404).json({ success: false, error: 'Customer not found' });
      return;
    }

    const [payments, total, invoices] = await Promise.all([
      prisma.payment.findMany({
        where: { customerId },
        skip,
        take: limit,
        orderBy: { paymentDate: 'desc' },
        include: {
          invoice: { select: { id: true, invoiceNumber: true, totalAmount: true } },
        },
      }),
      prisma.payment.count({ where: { customerId } }),
      prisma.invoice.findMany({
        where: {
          customerId,
          status: { notIn: ['DRAFT', 'CANCELLED'] },
        },
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          paidAmount: true,
          dueDate: true,
          status: true,
          invoiceDate: true,
        },
        orderBy: { dueDate: 'asc' },
        take: 200,
      }),
    ]);

    const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    const totalPaid = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
    const totalOutstanding = totalInvoiced - totalPaid;

    const now = new Date();
    const unpaidInvoices = invoices
      .filter((inv) => inv.paidAmount < inv.totalAmount)
      .map((inv) => ({
        ...inv,
        outstanding: inv.totalAmount - inv.paidAmount,
        isOverdue: inv.dueDate ? inv.dueDate < now : false,
      }));

    res.json({
      success: true,
      data: {
        customer: { id: customer.id, name: customer.name },
        summary: {
          totalInvoiced,
          totalPaid,
          totalOutstanding,
          unpaidInvoiceCount: unpaidInvoices.length,
        },
        unpaidInvoices,
        payments,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    logger.error({ err: error }, 'getCustomerPayments error');
    res.status(500).json({ success: false, error: 'Failed to fetch customer payments' });
  }
}

// ============================================================================
// SUPPLIER PAYMENT HISTORY + OUTSTANDING
// ============================================================================

export async function getSupplierPayments(req: AuthRequest, res: Response): Promise<void> {
  try {
    const supplierId = typeof req.params.supplierId === 'string' ? req.params.supplierId : '';
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);
    const skip = (page - 1) * limit;

    const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
    if (!supplier) {
      res.status(404).json({ success: false, error: 'Supplier not found' });
      return;
    }

    const [payments, total, purchaseOrders] = await Promise.all([
      prisma.payment.findMany({
        where: { supplierId },
        skip,
        take: limit,
        orderBy: { paymentDate: 'desc' },
        include: {
          purchaseOrder: { select: { id: true, poNumber: true, totalValue: true } },
        },
      }),
      prisma.payment.count({ where: { supplierId } }),
      prisma.purchaseOrder.findMany({
        where: {
          supplierId,
          status: { notIn: ['DRAFT', 'CANCELLED'] },
        },
        select: {
          id: true,
          poNumber: true,
          totalValue: true,
          subtotal: true,
          paidAmount: true,
          status: true,
          orderDate: true,
          expectedDate: true,
        },
        orderBy: { orderDate: 'desc' },
        take: 200,
      }),
    ]);

    const totalOrdered = purchaseOrders.reduce((sum, po) => sum + (po.totalValue ?? po.subtotal), 0);
    const totalPaid = purchaseOrders.reduce((sum, po) => sum + po.paidAmount, 0);
    const totalOutstanding = totalOrdered - totalPaid;

    const unpaidPOs = purchaseOrders
      .filter((po) => po.paidAmount < (po.totalValue ?? po.subtotal))
      .map((po) => ({
        ...po,
        outstanding: (po.totalValue ?? po.subtotal) - po.paidAmount,
      }));

    res.json({
      success: true,
      data: {
        supplier: { id: supplier.id, name: supplier.name },
        summary: {
          totalOrdered,
          totalPaid,
          totalOutstanding,
          unpaidPOCount: unpaidPOs.length,
        },
        unpaidPOs,
        payments,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    logger.error({ err: error }, 'getSupplierPayments error');
    res.status(500).json({ success: false, error: 'Failed to fetch supplier payments' });
  }
}

// ============================================================================
// OVERDUE INVOICES
// ============================================================================

export async function getOverdueInvoices(req: AuthRequest, res: Response): Promise<void> {
  try {
    const now = new Date();
    const { page, take, skip } = parsePagination(req.query);

    // Prisma can't do column comparisons in findMany, so we fetch and filter in JS
    const overdueInvoices = await prisma.invoice.findMany({
      where: {
        dueDate: { lt: now },
        status: { notIn: ['DRAFT', 'CANCELLED'] },
      },
      include: {
        customer: { select: { id: true, name: true, email: true, phone: true } },
      },
      orderBy: { dueDate: 'asc' },
    });

    // Filter out fully paid invoices (paidAmount < totalAmount can't be expressed as a Prisma filter for column comparison)
    const unpaid = overdueInvoices.filter((inv) => inv.paidAmount < inv.totalAmount);

    const result = unpaid.slice(skip, skip + take).map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customer: inv.customer,
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      outstanding: inv.totalAmount - inv.paidAmount,
      dueDate: inv.dueDate,
      daysOverdue: Math.floor((now.getTime() - inv.dueDate!.getTime()) / (1000 * 60 * 60 * 24)),
      invoiceDate: inv.invoiceDate,
    }));

    res.json({
      success: true,
      data: result,
      meta: { page, limit: take, total: unpaid.length },
    });
  } catch (error) {
    logger.error({ err: error }, 'getOverdueInvoices error');
    res.status(500).json({ success: false, error: 'Failed to fetch overdue invoices' });
  }
}
