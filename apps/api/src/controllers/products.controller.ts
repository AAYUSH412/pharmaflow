import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma, DosageForm } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { getNextSimpleNumber } from '../utils/number-generator';
import { parsePagination } from '../utils/pagination';
import { RELATED_LIST_LIMIT } from '../utils/constants';

const isUniqueConstraintError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') {
    return false;
  }
  return (error as { code?: string }).code === 'P2002';
};

export const getProducts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      search = '',
      dosageForm = '',
      therapeuticCategory = '',
      brandName = '',
      customerId = '',
      isActive = '' as string,
      sort = '',
      sortDir = 'desc',
    } = req.query as Record<string, string>;
    const { page, take, skip } = parsePagination(req.query);

    const SORTABLE_FIELDS: Record<string, keyof Prisma.ProductOrderByWithRelationInput> = {
      name: 'name',
      sellingPrice: 'sellingPrice',
      createdAt: 'createdAt',
    };
    const orderBy: Prisma.ProductOrderByWithRelationInput =
      sort && SORTABLE_FIELDS[sort]
        ? { [SORTABLE_FIELDS[sort]]: sortDir === 'asc' ? 'asc' : 'desc' }
        : { createdAt: 'desc' };

    const where: Prisma.ProductWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { code: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (dosageForm) {
      where.dosageForm = dosageForm as DosageForm;
    }

    if (therapeuticCategory) {
      where.therapeuticCategory = therapeuticCategory as string;
    }

    if (brandName) {
      where.brandName = { equals: brandName, mode: 'insensitive' };
    }

    if (customerId) {
      where.customerId = customerId as string;
    }

    if ((isActive as string) !== '') {
      where.isActive = (isActive as string) === 'true';
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          formulation: {
            select: { id: true, name: true, code: true },
          },
          customer: {
            select: { id: true, name: true },
          },
          _count: {
            select: {
              inquiryItems: true,
              quotationItems: true,
              invoiceItems: true,
            },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      success: true,
      data: products,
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

export const createProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      name,
      code,
      brandName,
      therapeuticCategory,
      dosageForm,
      description,
      hsnCode,
      defaultGstRate,
      sellingPrice,
      unit,
      packSize,
      shelfLife,
      storageConditions,
      fssaiApprovalNo,
      formulationId,
      customerId,
      msdsUrl,
      coaRequired,
      minStockLevel,
      maxStockLevel,
    } = req.body;

    const productCode = code || await getNextSimpleNumber('PROD');

    const product = await prisma.product.create({
      data: {
        name,
        code: productCode,
        brandName,
        therapeuticCategory,
        dosageForm,
        description,
        hsnCode,
        defaultGstRate: defaultGstRate ?? 12,
        sellingPrice: sellingPrice ?? 0,
        unit: unit ?? 'Strip',
        packSize,
        shelfLife,
        storageConditions,
        fssaiApprovalNo,
        formulationId: formulationId || null,
        customerId: customerId || null,
        msdsUrl,
        coaRequired: coaRequired ?? true,
        minStockLevel,
        maxStockLevel,
      },
      include: {
        formulation: {
          select: { id: true, name: true, code: true },
        },
        customer: {
          select: { id: true, name: true },
        },
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'PRODUCT',
      entityId: product.id,
      changes: { name: product.name, code: product.code },
    });

    res.status(201).json({
      success: true,
      data: product,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      res.status(409).json({
        success: false,
        error: 'A product with this code already exists',
      });
      return;
    }
    next(error);
  }
};

export const getProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params['id'] as string;

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        formulation: {
          select: { id: true, name: true, code: true },
        },
        customer: {
          select: { id: true, name: true },
        },
        inquiryItems: {
          include: {
            inquiry: {
              select: { id: true, inquiryNumber: true, customer: { select: { name: true } } },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
        quotationItems: {
          include: {
            quotation: {
              select: { id: true, quotationNumber: true, customer: { select: { name: true } } },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
        invoiceItems: {
          include: {
            invoice: {
              select: { id: true, invoiceNumber: true, customer: { select: { name: true } } },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: RELATED_LIST_LIMIT,
        },
      },
    });

    if (!product) {
      res.status(404).json({
        success: false,
        error: 'Product not found',
      });
      return;
    }

    res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params['id'] as string;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({
        success: false,
        error: 'Product not found',
      });
      return;
    }

    const {
      name,
      code,
      brandName,
      therapeuticCategory,
      dosageForm,
      description,
      hsnCode,
      defaultGstRate,
      sellingPrice,
      unit,
      packSize,
      shelfLife,
      storageConditions,
      fssaiApprovalNo,
      formulationId,
      customerId,
      msdsUrl,
      coaRequired,
      minStockLevel,
      maxStockLevel,
      isActive,
    } = req.body;

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(code !== undefined && { code }),
        ...(brandName !== undefined && { brandName }),
        ...(therapeuticCategory !== undefined && { therapeuticCategory }),
        ...(dosageForm !== undefined && { dosageForm }),
        ...(description !== undefined && { description }),
        ...(hsnCode !== undefined && { hsnCode }),
        ...(defaultGstRate !== undefined && { defaultGstRate }),
        ...(sellingPrice !== undefined && { sellingPrice }),
        ...(unit !== undefined && { unit }),
        ...(packSize !== undefined && { packSize }),
        ...(shelfLife !== undefined && { shelfLife }),
        ...(storageConditions !== undefined && { storageConditions }),
        ...(fssaiApprovalNo !== undefined && { fssaiApprovalNo }),
        ...(formulationId !== undefined && { formulationId: formulationId || null }),
        ...(customerId !== undefined && { customerId: customerId || null }),
        ...(msdsUrl !== undefined && { msdsUrl }),
        ...(coaRequired !== undefined && { coaRequired }),
        ...(minStockLevel !== undefined && { minStockLevel }),
        ...(maxStockLevel !== undefined && { maxStockLevel }),
        ...(isActive !== undefined && { isActive }),
      },
      include: {
        formulation: {
          select: { id: true, name: true, code: true },
        },
        customer: {
          select: { id: true, name: true },
        },
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'PRODUCT',
      entityId: product.id,
      changes: { name: product.name, code: product.code },
    });

    res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      res.status(409).json({
        success: false,
        error: 'A product with this code already exists',
      });
      return;
    }
    next(error);
  }
};

export const deleteProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params['id'] as string;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({
        success: false,
        error: 'Product not found',
      });
      return;
    }

    await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'PRODUCT',
      entityId: id,
      changes: { name: existing.name, code: existing.code },
    });

    res.json({
      success: true,
      message: 'Product deactivated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const activateProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid product id' }); return; }

    const existing = await prisma.product.findUnique({ where: { id }, select: { id: true, isActive: true } });
    if (!existing) { res.status(404).json({ success: false, error: 'Product not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Product is already active' }); return; }

    await prisma.product.update({ where: { id }, data: { isActive: true } });
    await createAuditLog({ userId: req.user!.id, action: 'UPDATE', entity: 'PRODUCT', entityId: id, changes: { isActive: true } });
    res.json({ success: true, message: 'Product activated successfully' });
  } catch (error) { next(error); }
};

export const permanentDeleteProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid product id' }); return; }

    const existing = await prisma.product.findUnique({
      where: { id },
      select: { id: true, isActive: true, _count: { select: { invoiceItems: true, quotationItems: true, inquiryItems: true } } },
    });
    if (!existing) { res.status(404).json({ success: false, error: 'Product not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Deactivate the product before permanently deleting' }); return; }

    const linked = existing._count.invoiceItems + existing._count.quotationItems + existing._count.inquiryItems;
    if (linked > 0) {
      res.status(409).json({ success: false, error: `Cannot permanently delete: product has ${linked} linked record(s) (invoices, quotations, or inquiries).` });
      return;
    }

    await prisma.product.delete({ where: { id } });
    res.json({ success: true, message: 'Product permanently deleted' });
  } catch (error) { next(error); }
};

export const getProductBrands = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rows = await prisma.product.findMany({
      where: { brandName: { not: null } },
      distinct: ['brandName'],
      select: { brandName: true },
      orderBy: { brandName: 'asc' },
    });
    const brands = rows.map((r) => r.brandName).filter(Boolean) as string[];
    res.json({ success: true, data: brands });
  } catch (error) {
    next(error);
  }
};
