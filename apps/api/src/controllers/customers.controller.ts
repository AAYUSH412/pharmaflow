import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import type { CustomerType } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { parsePagination } from '../utils/pagination';
import { RELATED_LIST_LIMIT } from '../utils/constants';

export const getCustomers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { search = '', customerType = '', isActive, sort, sortDir } = req.query;
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.CustomerWhereInput = {};

    // isActive filter — default to active-only when param absent
    if (isActive === 'false') {
      where.isActive = false;
    } else if (isActive === 'true' || !isActive) {
      where.isActive = true;
    }
    // isActive === 'all' → no filter

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { contactPerson: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } },
        { phone: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (customerType) {
      where.customerType = customerType as CustomerType;
    }

    const SORTABLE = ['name', 'createdAt', 'paymentTerms', 'creditLimit'] as const;
    type SortField = typeof SORTABLE[number];
    const sortField: SortField = SORTABLE.includes(sort as SortField) ? (sort as SortField) : 'createdAt';
    const orderBy: Prisma.CustomerOrderByWithRelationInput = {
      [sortField]: (sortDir === 'asc' ? 'asc' : 'desc'),
    };

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          _count: {
            select: {
              inquiries: true,
              quotations: true,
              invoices: true,
              payments: true,
            },
          },
        },
      }),
      prisma.customer.count({ where }),
    ]);

    // Attach outstanding balance to each customer on this page
    const outstandingMap: Record<string, number> = {};
    if (customers.length > 0) {
      const ids = customers.map((c) => c.id);
      const rows = await prisma.$queryRaw<Array<{ customerId: string; outstanding: number }>>`
        SELECT "customerId", COALESCE(SUM("totalAmount" - "paidAmount"), 0)::float AS outstanding
        FROM "Invoice"
        WHERE status = 'FINALIZED'
          AND "paidAmount" < "totalAmount"
          AND "customerId" IN (${Prisma.join(ids)})
        GROUP BY "customerId"
      `;
      for (const r of rows) {
        outstandingMap[r.customerId] = Number(r.outstanding);
      }
    }

    res.json({
      success: true,
      data: customers.map((c) => ({ ...c, outstandingBalance: outstandingMap[c.id] ?? 0 })),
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

export const createCustomer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      name,
      contactPerson,
      email,
      phone,
      gstin,
      pan,
      drugLicenseNo,
      address,
      city,
      state,
      pincode,
      shippingAddress,
      shippingCity,
      shippingState,
      shippingPincode,
      website,
      paymentTerms,
      creditLimit,
      customerType = 'REGULAR',
      rating,
      notes,
    } = req.body;

    // Check for duplicate GSTIN
    if (gstin) {
      const existing = await prisma.customer.findFirst({
        where: { gstin, isActive: true },
      });
      if (existing) {
        res.status(409).json({
          success: false,
          error: 'A customer with this GSTIN already exists',
        });
        return;
      }
    }

    const customer = await prisma.customer.create({
      data: {
        name,
        contactPerson,
        email,
        phone,
        gstin,
        pan,
        drugLicenseNo,
        address,
        city,
        state,
        pincode,
        shippingAddress,
        shippingCity,
        shippingState,
        shippingPincode,
        website,
        paymentTerms: paymentTerms != null ? Number(paymentTerms) : null,
        creditLimit: creditLimit != null ? Number(creditLimit) : null,
        customerType,
        rating: rating != null ? Number(rating) : null,
        notes,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'Customer',
      entityId: customer.id,
      after: { name: customer.name, gstin: customer.gstin, customerType: customer.customerType },
      req,
    });

    res.status(201).json({
      success: true,
      data: customer,
      message: 'Customer created successfully',
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ success: false, error: 'A customer with this data already exists' });
      return;
    }
    next(error);
  }
};

export const getCustomer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid customer id' });
      return;
    }

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        inquiries: {
          orderBy: { createdAt: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
        quotations: {
          orderBy: { createdAt: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
        _count: {
          select: {
            inquiries: true,
            quotations: true,
            invoices: true,
            payments: true,
          },
        },
      },
    });

    if (!customer) {
      res.status(404).json({
        success: false,
        error: 'Customer not found',
      });
      return;
    }

    res.json({
      success: true,
      data: customer,
    });
  } catch (error) {
    next(error);
  }
};

export const updateCustomer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid customer id' });
      return;
    }

    // Whitelist allowed fields to prevent mass assignment
    const allowedFields = [
      'name', 'contactPerson', 'email', 'phone', 'gstin', 'pan', 'drugLicenseNo',
      'address', 'city', 'state', 'pincode',
      'shippingAddress', 'shippingCity', 'shippingState', 'shippingPincode',
      'website', 'paymentTerms', 'creditLimit', 'customerType', 'rating', 'notes', 'isActive',
    ];

    // Check for duplicate GSTIN on update (when GSTIN changes OR when reactivating)
    const { gstin: newGstin } = req.body;
    if (newGstin) {
      const existing = await prisma.customer.findFirst({
        where: { gstin: newGstin, isActive: true, id: { not: id } },
      });
      if (existing) {
        res.status(409).json({
          success: false,
          error: 'A customer with this GSTIN already exists',
        });
        return;
      }
    }

    // Check for duplicate GSTIN when reactivating an inactive record
    if (req.body.isActive === true && !newGstin) {
      const currentRecord = await prisma.customer.findUnique({
        where: { id },
        select: { gstin: true },
      });
      if (currentRecord?.gstin) {
        const existing = await prisma.customer.findFirst({
          where: { gstin: currentRecord.gstin, isActive: true, id: { not: id } },
        });
        if (existing) {
          res.status(409).json({
            success: false,
            error: 'A customer with this GSTIN already exists',
          });
          return;
        }
      }
    }

    const updateData: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updateData[field] = req.body[field];
      }
    }

    const beforeCustomer = await prisma.customer.findUnique({
      where: { id },
      select: Object.fromEntries(allowedFields.map((f) => [f, true])) as Record<string, true>,
    });

    const customer = await prisma.customer.update({
      where: { id },
      data: updateData as Prisma.CustomerUpdateInput,
    });

    const beforeData: Record<string, unknown> = {};
    for (const field of Object.keys(updateData)) {
      beforeData[field] = (beforeCustomer as any)?.[field] ?? null;
    }

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'Customer',
      entityId: id,
      before: beforeData,
      after: updateData,
      req,
    });

    res.json({
      success: true,
      data: customer,
      message: 'Customer updated successfully',
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ success: false, error: 'A customer with this data already exists' });
      return;
    }
    next(error);
  }
};

export const deleteCustomer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid customer id' });
      return;
    }

    await prisma.customer.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'Customer',
      entityId: id,
      before: { isActive: true },
      after: { isActive: false },
      req,
    });

    res.json({
      success: true,
      message: 'Customer deactivated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const activateCustomer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid customer id' }); return; }

    const existing = await prisma.customer.findUnique({ where: { id }, select: { id: true, isActive: true } });
    if (!existing) { res.status(404).json({ success: false, error: 'Customer not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Customer is already active' }); return; }

    await prisma.customer.update({ where: { id }, data: { isActive: true } });
    await createAuditLog({ userId: req.user!.id, action: 'UPDATE', entity: 'Customer', entityId: id, before: { isActive: false }, after: { isActive: true }, req });
    res.json({ success: true, message: 'Customer activated successfully' });
  } catch (error) { next(error); }
};

export const permanentDeleteCustomer = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid customer id' }); return; }

    const existing = await prisma.customer.findUnique({
      where: { id },
      select: { id: true, isActive: true, _count: { select: { invoices: true, quotations: true, payments: true, inquiries: true } } },
    });
    if (!existing) { res.status(404).json({ success: false, error: 'Customer not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Deactivate the customer before permanently deleting' }); return; }

    const linked = existing._count.invoices + existing._count.quotations + existing._count.payments + existing._count.inquiries;
    if (linked > 0) {
      res.status(409).json({ success: false, error: `Cannot permanently delete: customer has ${linked} linked record(s) (invoices, quotations, payments, or inquiries).` });
      return;
    }

    await prisma.customer.delete({ where: { id } });
    res.json({ success: true, message: 'Customer permanently deleted' });
  } catch (error) { next(error); }
};

export const getCustomerInquiries = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid customer id' });
      return;
    }
    const { page, take, skip } = parsePagination(req.query);

    const [inquiries, total] = await Promise.all([
      prisma.inquiry.findMany({
        where: { customerId: id },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          items: true,
        },
      }),
      prisma.inquiry.count({ where: { customerId: id } }),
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

export const getCustomerInvoices = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid customer id' });
      return;
    }
    const { page, take, skip } = parsePagination(req.query);

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where: { customerId: id },
        skip,
        take,
        orderBy: { invoiceDate: 'desc' },
        // P7: Removed items/payments includes — list view shows invoice totals only.
        // Detail view at /api/invoices/:id includes items and payments when needed.
      }),
      prisma.invoice.count({ where: { customerId: id } }),
    ]);

    res.json({
      success: true,
      data: invoices,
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

export const getCustomerOutstanding = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid customer id' });
      return;
    }

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        invoices: {
          where: { status: { not: 'CANCELLED' } },
          select: {
            id: true,
            invoiceNumber: true,
            invoiceDate: true,
            dueDate: true,
            totalAmount: true,
            status: true,
            payments: { select: { amount: true } },
          },
          orderBy: { dueDate: 'asc' },
        },
      },
    });

    if (!customer) {
      res.status(404).json({ success: false, error: 'Customer not found' });
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const invoices = customer.invoices.map((inv) => {
      const paidAmount = inv.payments.reduce((s, p) => s + p.amount, 0);
      const balanceAmount = Math.max(inv.totalAmount - paidAmount, 0);
      const dueDate = inv.dueDate ? new Date(inv.dueDate) : new Date(inv.invoiceDate);
      const msPerDay = 1000 * 60 * 60 * 24;
      const daysOverdue = Math.floor((today.getTime() - dueDate.getTime()) / msPerDay);
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        totalAmount: inv.totalAmount,
        paidAmount,
        balanceAmount,
        dueDate: dueDate.toISOString(),
        daysOverdue,
        status: inv.status,
      };
    }).filter((inv) => inv.balanceAmount > 0);

    const totalOutstanding = invoices.reduce((s, inv) => s + inv.balanceAmount, 0);

    const buckets = {
      current: invoices.filter((i) => i.daysOverdue <= 0).reduce((s, i) => s + i.balanceAmount, 0),
      days31_60: invoices.filter((i) => i.daysOverdue > 30 && i.daysOverdue <= 60).reduce((s, i) => s + i.balanceAmount, 0),
      days61_90: invoices.filter((i) => i.daysOverdue > 60 && i.daysOverdue <= 90).reduce((s, i) => s + i.balanceAmount, 0),
      days90Plus: invoices.filter((i) => i.daysOverdue > 90).reduce((s, i) => s + i.balanceAmount, 0),
    };

    res.json({
      success: true,
      data: {
        customerId: id,
        totalOutstanding,
        invoices,
        buckets,
      },
    });
  } catch (error) {
    next(error);
  }
};
