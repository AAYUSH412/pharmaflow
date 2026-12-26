import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma } from '@repo/database';
import { getFinancialYear, getFyDateRange } from '../utils/number-generator';
import {
  AUDIT_LOG_DASHBOARD_LIMIT,
  MS_PER_3_DAYS,
  MS_PER_7_DAYS,
  MS_PER_30_DAYS,
  MS_PER_90_DAYS,
} from '../utils/constants';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Financial year month order: Apr(3) → Mar(2)
const FY_MONTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2];

// ============================================
// GET /api/dashboard/stats
// ============================================
export const getStats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const [
      totalSuppliers,
      totalCustomers,
      totalProducts,
      activePurchaseOrders,
      batchesInProgress,
      invoiceAgg,
      poAgg,
      rawMaterialAgg,
    ] = await Promise.all([
      prisma.supplier.count({ where: { isActive: true } }),
      prisma.customer.count({ where: { isActive: true } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.purchaseOrder.count({
        where: { status: { in: ['DRAFT', 'SENT', 'CONFIRMED', 'PARTIAL_DELIVERY'] } },
      }),
      prisma.batchRecord.count({
        where: { status: { in: ['IN_PROGRESS', 'QC_PENDING'] } },
      }),
      // P2: Aggregate receivables in DB instead of loading all invoices
      prisma.$queryRaw<[{ pendingCount: number; totalReceivables: number }]>`
        SELECT
          COUNT(*)::int AS "pendingCount",
          COALESCE(SUM("totalAmount" - "paidAmount"), 0)::float AS "totalReceivables"
        FROM "Invoice"
        WHERE status = 'FINALIZED' AND "totalAmount" > "paidAmount"
      `,
      // P2: Aggregate payables in DB instead of loading all POs
      prisma.$queryRaw<[{ totalPayables: number }]>`
        SELECT COALESCE(SUM("totalValue" - "paidAmount"), 0)::float AS "totalPayables"
        FROM "PurchaseOrder"
        WHERE status IN ('CONFIRMED','PARTIAL_DELIVERY') AND "totalValue" > "paidAmount"
      `,
      // P2: Count low stock in DB instead of loading all materials
      prisma.$queryRaw<[{ lowStockCount: number }]>`
        SELECT COUNT(*)::int AS "lowStockCount"
        FROM "RawMaterial"
        WHERE "isActive" = true AND "minStockLevel" IS NOT NULL AND "currentStock" < "minStockLevel"
      `,
    ]);

    const pendingInvoiceCount = invoiceAgg[0].pendingCount;
    const totalReceivables = invoiceAgg[0].totalReceivables;
    const totalPayables = poAgg[0].totalPayables;
    const lowStockCount = rawMaterialAgg[0].lowStockCount;

    res.json({
      success: true,
      data: {
        totalSuppliers,
        totalCustomers,
        totalProducts,
        activePurchaseOrders,
        batchesInProgress,
        pendingInvoiceCount,
        lowStockCount,
        totalReceivables: Math.round(totalReceivables * 100) / 100,
        totalPayables: Math.round(totalPayables * 100) / 100,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/dashboard/recent-activity
// ============================================
export const getRecentActivity = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const logs = await prisma.auditLog.findMany({
      take: AUDIT_LOG_DASHBOARD_LIMIT,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        createdAt: true,
        ipAddress: true,
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    res.json({ success: true, data: logs });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/dashboard/alerts
// ============================================
export const getAlerts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const now = new Date();
    const in7Days = new Date(now.getTime() + MS_PER_7_DAYS);
    const in30Days = new Date(now.getTime() + MS_PER_30_DAYS);
    const sevenDaysAgo = new Date(now.getTime() - MS_PER_7_DAYS);
    const threeDaysAgo = new Date(now.getTime() - MS_PER_3_DAYS);
    const ninetyDaysAgo = new Date(now.getTime() - MS_PER_90_DAYS);

    const [
      lowStockRaw, overdueInvoicesRaw, expiringDocuments, stalePOs,
      expiringQuotationsRaw, approachingInvoicesRaw, stuckBatchesRaw, creditLimitExceededRaw,
      calibrationOverdueRaw, maintenanceOverdueRaw, calibrationApproachingRaw,
      deliveryOverduePOsRaw, stalledBatchesRaw, lowYieldBatchesRaw, expiredDocumentsRaw,
    ] = await Promise.all([
      // Filter low stock entirely in DB — avoids JS post-filter and the take:50 blind spot
      prisma.$queryRaw<Array<{ id: string; name: string; code: string; unit: string; currentStock: number; minStockLevel: number }>>`
        SELECT id, name, code, unit, "currentStock", "minStockLevel"
        FROM "RawMaterial"
        WHERE "isActive" = true
          AND "minStockLevel" IS NOT NULL
          AND "currentStock" < "minStockLevel"
        ORDER BY ("minStockLevel" - "currentStock") DESC
        LIMIT 20
      `,
      // Filter unpaid + overdue entirely in DB with column comparison
      prisma.$queryRaw<Array<{ id: string; invoiceNumber: string; totalAmount: number; paidAmount: number; dueDate: Date; customerId: string; customerName: string }>>`
        SELECT i.id, i."invoiceNumber", i."totalAmount", i."paidAmount", i."dueDate",
               c.id AS "customerId", c.name AS "customerName"
        FROM "Invoice" i
        JOIN "Customer" c ON c.id = i."customerId"
        WHERE i.status = 'FINALIZED'
          AND i."dueDate" < ${now}
          AND i."paidAmount" < i."totalAmount"
        ORDER BY i."dueDate" ASC
        LIMIT 20
      `,
      prisma.document.findMany({
        where: { expiresAt: { gte: now, lte: in30Days } },
        select: {
          id: true,
          name: true,
          type: true,
          expiresAt: true,
          supplierId: true,
          customerId: true,
        },
        orderBy: { expiresAt: 'asc' },
      }),
      prisma.purchaseOrder.findMany({
        where: {
          status: { in: ['CONFIRMED', 'PARTIAL_DELIVERY'] },
          updatedAt: { lt: sevenDaysAgo },
        },
        select: {
          id: true,
          poNumber: true,
          status: true,
          updatedAt: true,
          supplier: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'asc' },
      }),
      // Quotations expiring within 7 days (still active — not accepted/rejected/expired)
      prisma.$queryRaw<Array<{ id: string; quotationNumber: string; validUntil: Date; customerId: string; customerName: string }>>`
        SELECT q.id, q."quotationNumber", q."validUntil",
               c.id AS "customerId", c.name AS "customerName"
        FROM "Quotation" q
        JOIN "Customer" c ON c.id = q."customerId"
        WHERE q.status IN ('DRAFT', 'SENT', 'VIEWED')
          AND q."validUntil" >= ${now}
          AND q."validUntil" <= ${in7Days}
        ORDER BY q."validUntil" ASC
        LIMIT 20
      `,
      // Finalized invoices due within 7 days that still have an outstanding balance
      prisma.$queryRaw<Array<{ id: string; invoiceNumber: string; totalAmount: number; paidAmount: number; dueDate: Date; customerId: string; customerName: string }>>`
        SELECT i.id, i."invoiceNumber", i."totalAmount", i."paidAmount", i."dueDate",
               c.id AS "customerId", c.name AS "customerName"
        FROM "Invoice" i
        JOIN "Customer" c ON c.id = i."customerId"
        WHERE i.status = 'FINALIZED'
          AND i."dueDate" >= ${now}
          AND i."dueDate" <= ${in7Days}
          AND i."paidAmount" < i."totalAmount"
        ORDER BY i."dueDate" ASC
        LIMIT 20
      `,
      // Batches in QC_PENDING with no update for more than 3 days
      prisma.$queryRaw<Array<{ id: string; batchNumber: string; qcStatus: string; updatedAt: Date; formulationId: string; formulationName: string }>>`
        SELECT b.id, b."batchNumber", b."qcStatus", b."updatedAt",
               f.id AS "formulationId", f.name AS "formulationName"
        FROM "BatchRecord" b
        JOIN "Formulation" f ON f.id = b."formulationId"
        WHERE b.status = 'QC_PENDING'
          AND b."updatedAt" < ${threeDaysAgo}
        ORDER BY b."updatedAt" ASC
        LIMIT 20
      `,
      // Customers whose total unpaid invoices exceed their credit limit
      prisma.$queryRaw<Array<{ id: string; name: string; creditLimit: number; outstanding: number }>>`
        SELECT c.id, c.name, c."creditLimit"::float,
               COALESCE(SUM(i."totalAmount" - i."paidAmount"), 0)::float AS outstanding
        FROM "Customer" c
        LEFT JOIN "Invoice" i ON i."customerId" = c.id
          AND i.status = 'FINALIZED'
          AND i."paidAmount" < i."totalAmount"
        WHERE c."creditLimit" IS NOT NULL
          AND c."isActive" = true
        GROUP BY c.id, c.name, c."creditLimit"
        HAVING COALESCE(SUM(i."totalAmount" - i."paidAmount"), 0) > c."creditLimit"
        ORDER BY (COALESCE(SUM(i."totalAmount" - i."paidAmount"), 0) - c."creditLimit") DESC
        LIMIT 20
      `,
      // Equipment with overdue calibration
      prisma.equipment.findMany({
        where: { isActive: true, nextCalibrationDue: { lt: now } },
        select: { id: true, name: true, code: true, status: true, location: true, nextCalibrationDue: true },
        orderBy: { nextCalibrationDue: 'asc' },
        take: 20,
      }),
      // Equipment with overdue maintenance
      prisma.equipment.findMany({
        where: { isActive: true, nextMaintenanceDue: { lt: now } },
        select: { id: true, name: true, code: true, status: true, location: true, nextMaintenanceDue: true },
        orderBy: { nextMaintenanceDue: 'asc' },
        take: 20,
      }),
      // Equipment with calibration due within 30 days (not already overdue)
      prisma.equipment.findMany({
        where: { isActive: true, nextCalibrationDue: { gte: now, lte: in30Days } },
        select: { id: true, name: true, code: true, status: true, location: true, nextCalibrationDue: true },
        orderBy: { nextCalibrationDue: 'asc' },
        take: 20,
      }),
      // Purchase orders past expected delivery date
      prisma.purchaseOrder.findMany({
        where: {
          status: { in: ['CONFIRMED', 'PARTIAL_DELIVERY'] },
          expectedDate: { lt: now },
        },
        select: {
          id: true,
          poNumber: true,
          status: true,
          expectedDate: true,
          supplier: { select: { id: true, name: true } },
        },
        orderBy: { expectedDate: 'asc' },
        take: 20,
      }),
      // Batches stalled in IN_PROGRESS for 7+ days
      prisma.batchRecord.findMany({
        where: { status: 'IN_PROGRESS', updatedAt: { lt: sevenDaysAgo } },
        select: {
          id: true,
          batchNumber: true,
          updatedAt: true,
          formulation: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'asc' },
        take: 20,
      }),
      // Batches with actual yield below 85% of planned (non-cancelled, last 90 days)
      prisma.$queryRaw<Array<{ id: string; batchNumber: string; plannedQty: number; actualQty: number; status: string; formulationId: string; formulationName: string }>>`
        SELECT b.id, b."batchNumber", b."plannedQty"::float, b."actualQty"::float, b.status,
               f.id AS "formulationId", f.name AS "formulationName"
        FROM "BatchRecord" b
        JOIN "Formulation" f ON f.id = b."formulationId"
        WHERE b."actualQty" IS NOT NULL
          AND b."actualQty" < 0.85 * b."plannedQty"
          AND b.status NOT IN ('CANCELLED', 'REJECTED')
          AND b."createdAt" > ${ninetyDaysAgo}
        ORDER BY (b."actualQty" / b."plannedQty") ASC
        LIMIT 20
      `,
      // Documents already past expiry date
      prisma.document.findMany({
        where: { expiresAt: { lt: now } },
        select: { id: true, name: true, type: true, expiresAt: true, supplierId: true, customerId: true },
        orderBy: { expiresAt: 'asc' },
        take: 20,
      }),
    ]);

    // DB already filtered: all items here are genuinely low stock
    const lowStock = lowStockRaw.map((m) => ({
      ...m,
      currentStock: Number(m.currentStock),
      minStockLevel: Number(m.minStockLevel),
      deficit: Math.round((Number(m.minStockLevel) - Number(m.currentStock)) * 100) / 100,
    }));

    // DB already filtered: all items here are overdue and partially/fully unpaid
    const overdueInvoices = overdueInvoicesRaw.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      totalAmount: Number(i.totalAmount),
      paidAmount: Number(i.paidAmount),
      dueDate: i.dueDate,
      outstanding: Math.round((Number(i.totalAmount) - Number(i.paidAmount)) * 100) / 100,
      daysOverdue: Math.floor(
        (now.getTime() - new Date(i.dueDate).getTime()) / (1000 * 60 * 60 * 24),
      ),
      customer: { id: i.customerId, name: i.customerName },
    }));

    const expiringQuotations = expiringQuotationsRaw.map((q) => ({
      id: q.id,
      quotationNumber: q.quotationNumber,
      validUntil: q.validUntil,
      daysLeft: Math.ceil((new Date(q.validUntil).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
      customer: { id: q.customerId, name: q.customerName },
    }));

    const approachingInvoices = approachingInvoicesRaw.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      totalAmount: Number(i.totalAmount),
      paidAmount: Number(i.paidAmount),
      dueDate: i.dueDate,
      outstanding: Math.round((Number(i.totalAmount) - Number(i.paidAmount)) * 100) / 100,
      daysUntilDue: Math.ceil((new Date(i.dueDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
      customer: { id: i.customerId, name: i.customerName },
    }));

    const stuckBatches = stuckBatchesRaw.map((b) => ({
      id: b.id,
      batchNumber: b.batchNumber,
      qcStatus: b.qcStatus,
      updatedAt: b.updatedAt,
      daysStuck: Math.floor((now.getTime() - new Date(b.updatedAt).getTime()) / (1000 * 60 * 60 * 24)),
      formulation: { id: b.formulationId, name: b.formulationName },
    }));

    const creditLimitExceeded = creditLimitExceededRaw.map((c) => ({
      id: c.id,
      name: c.name,
      creditLimit: Math.round(Number(c.creditLimit) * 100) / 100,
      outstanding: Math.round(Number(c.outstanding) * 100) / 100,
      excess: Math.round((Number(c.outstanding) - Number(c.creditLimit)) * 100) / 100,
    }));

    const msPerDay = 1000 * 60 * 60 * 24;

    const calibrationOverdue = calibrationOverdueRaw.map((e) => ({
      id: e.id,
      name: e.name,
      code: e.code,
      status: e.status,
      location: e.location,
      nextCalibrationDue: e.nextCalibrationDue,
      daysOverdue: Math.floor((now.getTime() - new Date(e.nextCalibrationDue!).getTime()) / msPerDay),
    }));

    const maintenanceOverdue = maintenanceOverdueRaw.map((e) => ({
      id: e.id,
      name: e.name,
      code: e.code,
      status: e.status,
      location: e.location,
      nextMaintenanceDue: e.nextMaintenanceDue,
      daysOverdue: Math.floor((now.getTime() - new Date(e.nextMaintenanceDue!).getTime()) / msPerDay),
    }));

    const calibrationApproaching = calibrationApproachingRaw.map((e) => ({
      id: e.id,
      name: e.name,
      code: e.code,
      status: e.status,
      location: e.location,
      nextCalibrationDue: e.nextCalibrationDue,
      daysUntilDue: Math.ceil((new Date(e.nextCalibrationDue!).getTime() - now.getTime()) / msPerDay),
    }));

    const deliveryOverduePOs = deliveryOverduePOsRaw.map((po) => ({
      id: po.id,
      poNumber: po.poNumber,
      status: po.status,
      expectedDate: po.expectedDate,
      daysOverdue: Math.floor((now.getTime() - new Date(po.expectedDate!).getTime()) / msPerDay),
      supplier: po.supplier,
    }));

    const stalledBatches = stalledBatchesRaw.map((b) => ({
      id: b.id,
      batchNumber: b.batchNumber,
      updatedAt: b.updatedAt,
      daysStalled: Math.floor((now.getTime() - new Date(b.updatedAt).getTime()) / msPerDay),
      formulation: b.formulation,
    }));

    const lowYieldBatches = lowYieldBatchesRaw.map((b) => ({
      id: b.id,
      batchNumber: b.batchNumber,
      plannedQty: Number(b.plannedQty),
      actualQty: Number(b.actualQty),
      yieldPct: Math.round((Number(b.actualQty) / Number(b.plannedQty)) * 100 * 10) / 10,
      status: b.status,
      formulation: { id: b.formulationId, name: b.formulationName },
    }));

    const expiredDocuments = expiredDocumentsRaw.map((doc) => ({
      id: doc.id,
      name: doc.name,
      type: doc.type,
      expiresAt: doc.expiresAt,
      daysExpired: Math.floor((now.getTime() - new Date(doc.expiresAt!).getTime()) / msPerDay),
      supplierId: doc.supplierId,
      customerId: doc.customerId,
    }));

    res.json({
      success: true,
      data: {
        lowStock,
        overdueInvoices,
        expiringDocuments,
        stalePOs,
        expiringQuotations,
        approachingInvoices,
        stuckBatches,
        creditLimitExceeded,
        calibrationOverdue,
        maintenanceOverdue,
        calibrationApproaching,
        deliveryOverduePOs,
        stalledBatches,
        lowYieldBatches,
        expiredDocuments,
        summary: {
          lowStockCount: lowStock.length,
          overdueInvoiceCount: overdueInvoices.length,
          expiringDocumentCount: expiringDocuments.length,
          stalePOCount: stalePOs.length,
          expiringQuotationCount: expiringQuotations.length,
          approachingInvoiceCount: approachingInvoices.length,
          stuckBatchCount: stuckBatches.length,
          creditLimitExceededCount: creditLimitExceeded.length,
          calibrationOverdueCount: calibrationOverdue.length,
          maintenanceOverdueCount: maintenanceOverdue.length,
          calibrationApproachingCount: calibrationApproaching.length,
          deliveryOverduePOCount: deliveryOverduePOs.length,
          stalledBatchCount: stalledBatches.length,
          lowYieldBatchCount: lowYieldBatches.length,
          expiredDocumentCount: expiredDocuments.length,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/dashboard/revenue/monthly
// ============================================
export const getMonthlyRevenue = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { start, end, fy } = getFyDateRange();

    // P3: Aggregate monthly revenue in DB instead of loading all invoices
    const monthlyRows = await prisma.$queryRaw<[{ month: number; revenue: number }]>`
      SELECT
        EXTRACT(MONTH FROM "invoiceDate")::int - 1 AS month,
        COALESCE(SUM("totalAmount"), 0)::float AS revenue
      FROM "Invoice"
      WHERE status = 'FINALIZED'
        AND "invoiceDate" >= ${start}
        AND "invoiceDate" <= ${end}
      GROUP BY EXTRACT(MONTH FROM "invoiceDate")
      ORDER BY EXTRACT(MONTH FROM "invoiceDate")
    `;

    const monthlyMap: Record<number, number> = {};
    for (const row of monthlyRows) {
      monthlyMap[row.month] = row.revenue;
    }

    const data = FY_MONTHS.map((m) => ({
      month: m + 1,
      monthName: MONTH_NAMES[m],
      revenue: Math.round((monthlyMap[m] || 0) * 100) / 100,
    }));

    res.json({ success: true, data, meta: { financialYear: fy } });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/dashboard/financial-summary
// ============================================
export const getFinancialSummary = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { start, end, fy } = getFyDateRange();

    const [invoiceAgg, paymentReceipts, poAgg, paymentPayouts] = await Promise.all([
      prisma.invoice.aggregate({
        where: { status: 'FINALIZED', invoiceDate: { gte: start, lte: end } },
        _sum: { totalAmount: true, paidAmount: true },
        _count: { id: true },
      }),
      prisma.payment.aggregate({
        where: { type: 'RECEIPT', paymentDate: { gte: start, lte: end } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.purchaseOrder.aggregate({
        where: {
          status: { not: 'CANCELLED' },
          orderDate: { gte: start, lte: end },
        },
        _sum: { totalValue: true, paidAmount: true },
        _count: { id: true },
      }),
      prisma.payment.aggregate({
        where: { type: 'PAYMENT', paymentDate: { gte: start, lte: end } },
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    const totalInvoiced = invoiceAgg._sum.totalAmount || 0;
    const totalCollected = paymentReceipts._sum.amount || 0;
    const totalOrdered = poAgg._sum.totalValue || 0;
    const totalPaidToSuppliers = paymentPayouts._sum.amount || 0;

    const r = (n: number) => Math.round(n * 100) / 100;

    res.json({
      success: true,
      data: {
        financialYear: fy,
        receivables: {
          totalInvoiced: r(totalInvoiced),
          totalCollected: r(totalCollected),
          outstanding: r(Math.max(0, totalInvoiced - totalCollected)),
          invoiceCount: invoiceAgg._count.id,
          receiptCount: paymentReceipts._count.id,
        },
        payables: {
          totalOrdered: r(totalOrdered),
          totalPaid: r(totalPaidToSuppliers),
          outstanding: r(Math.max(0, totalOrdered - totalPaidToSuppliers)),
          poCount: poAgg._count.id,
          paymentCount: paymentPayouts._count.id,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
