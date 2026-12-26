import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma } from '@repo/database';
import { getFyDateRange } from '../utils/number-generator';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FY_MONTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2];

const r = (n: number) => Math.round(n * 100) / 100;

// ============================================
// GET /api/reports/revenue  ?fy=25-26
// ============================================
export const getRevenueReport = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const fyParam = typeof req.query.fy === 'string' ? req.query.fy : undefined;
    const { start, end, fy } = getFyDateRange(fyParam);

    // P3: Aggregate monthly revenue in DB instead of loading all invoices
    const monthlyRows = await prisma.$queryRaw<
      [{ month: number; subtotal: number; gstAmount: number; totalAmount: number; count: number }]
    >`
      SELECT
        EXTRACT(MONTH FROM "invoiceDate")::int - 1 AS month,
        COALESCE(SUM(subtotal), 0)::float AS subtotal,
        COALESCE(SUM("gstAmount"), 0)::float AS "gstAmount",
        COALESCE(SUM("totalAmount"), 0)::float AS "totalAmount",
        COUNT(*)::int AS count
      FROM "Invoice"
      WHERE status = 'FINALIZED'
        AND "invoiceDate" >= ${start}
        AND "invoiceDate" <= ${end}
      GROUP BY EXTRACT(MONTH FROM "invoiceDate")
      ORDER BY EXTRACT(MONTH FROM "invoiceDate")
    `;

    type MonthBucket = { subtotal: number; gstAmount: number; totalAmount: number; count: number };
    const monthlyMap: Record<number, MonthBucket> = {};

    for (const row of monthlyRows) {
      monthlyMap[row.month] = {
        subtotal: row.subtotal,
        gstAmount: row.gstAmount,
        totalAmount: row.totalAmount,
        count: row.count,
      };
    }

    const monthly = FY_MONTHS.map((m) => ({
      month: m + 1,
      monthName: MONTH_NAMES[m],
      invoiceCount: monthlyMap[m]?.count || 0,
      subtotal: r(monthlyMap[m]?.subtotal || 0),
      gstAmount: r(monthlyMap[m]?.gstAmount || 0),
      totalAmount: r(monthlyMap[m]?.totalAmount || 0),
    }));

    const totals = monthly.reduce(
      (acc, m) => ({
        invoiceCount: acc.invoiceCount + m.invoiceCount,
        subtotal: acc.subtotal + m.subtotal,
        gstAmount: acc.gstAmount + m.gstAmount,
        totalAmount: acc.totalAmount + m.totalAmount,
      }),
      { invoiceCount: 0, subtotal: 0, gstAmount: 0, totalAmount: 0 }
    );

    res.json({ success: true, data: { financialYear: fy, monthly, totals } });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/reports/top-customers  ?fy=25-26&limit=10
// ============================================
export const getTopCustomers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const fyParam = typeof req.query.fy === 'string' ? req.query.fy : undefined;
    const limit = Math.min(parseInt(typeof req.query.limit === 'string' ? req.query.limit : '10', 10) || 10, 50);
    const { start, end, fy } = getFyDateRange(fyParam);

    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        city: string | null;
        invoiceCount: number;
        totalInvoiced: number;
        totalPaid: number;
      }>
    >`
      SELECT
        c.id,
        c.name,
        c.city,
        COUNT(i.id)::int            AS "invoiceCount",
        COALESCE(SUM(i."totalAmount"), 0)::float  AS "totalInvoiced",
        COALESCE(SUM(i."paidAmount"),  0)::float  AS "totalPaid"
      FROM "Invoice" i
      JOIN "Customer" c ON c.id = i."customerId"
      WHERE i.status = 'FINALIZED'
        AND i."invoiceDate" >= ${start}
        AND i."invoiceDate" <= ${end}
      GROUP BY c.id, c.name, c.city
      ORDER BY SUM(i."totalAmount") DESC
      LIMIT ${limit}
    `;

    const customers = rows.map((row) => ({
      customer: { id: row.id, name: row.name, city: row.city },
      invoiceCount: row.invoiceCount,
      totalInvoiced: r(row.totalInvoiced),
      totalPaid: r(row.totalPaid),
      outstanding: r(Math.max(0, row.totalInvoiced - row.totalPaid)),
    }));

    res.json({ success: true, data: { financialYear: fy, customers } });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/reports/top-products  ?fy=25-26&limit=10
// ============================================
export const getTopProducts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const fyParam = typeof req.query.fy === 'string' ? req.query.fy : undefined;
    const limit = Math.min(parseInt(typeof req.query.limit === 'string' ? req.query.limit : '10', 10) || 10, 50);
    const { start, end, fy } = getFyDateRange(fyParam);

    const rows = await prisma.$queryRaw<
      Array<{
        productName: string;
        hsnCode: string | null;
        unit: string;
        totalQty: number;
        totalValue: number;
        lineCount: number;
      }>
    >`
      SELECT
        MAX(ii."productName")             AS "productName",
        MAX(ii."hsnCode")                 AS "hsnCode",
        MAX(ii.unit)                      AS unit,
        SUM(ii.quantity)::float           AS "totalQty",
        SUM(ii.amount)::float             AS "totalValue",
        COUNT(ii.id)::int                 AS "lineCount"
      FROM "InvoiceItem" ii
      JOIN "Invoice" i ON i.id = ii."invoiceId"
      WHERE i.status = 'FINALIZED'
        AND i."invoiceDate" >= ${start}
        AND i."invoiceDate" <= ${end}
      GROUP BY LOWER(TRIM(ii."productName"))
      ORDER BY SUM(ii.amount) DESC
      LIMIT ${limit}
    `;

    const products = rows.map((p) => ({
      productName: p.productName,
      hsnCode: p.hsnCode,
      unit: p.unit,
      totalQty: r(p.totalQty),
      totalValue: r(p.totalValue),
      lineCount: p.lineCount,
    }));

    res.json({ success: true, data: { financialYear: fy, products } });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/reports/stock-summary
// ============================================
export const getStockSummary = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const materials = await prisma.rawMaterial.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
        category: true,
        unit: true,
        currentStock: true,
        minStockLevel: true,
        maxStockLevel: true,
        unitPrice: true,
      },
      orderBy: { name: 'asc' },
    });

    const summary = materials.map((m) => {
      const stockValue = r(m.currentStock * (m.unitPrice || 0));
      let status: 'OK' | 'LOW' | 'CRITICAL' | 'UNKNOWN' = 'UNKNOWN';
      if (m.minStockLevel !== null) {
        if (m.currentStock <= 0) status = 'CRITICAL';
        else if (m.currentStock < m.minStockLevel) status = 'LOW';
        else status = 'OK';
      }
      return { ...m, stockValue, status };
    });

    const totals = {
      totalMaterials: summary.length,
      totalStockValue: r(summary.reduce((s, m) => s + m.stockValue, 0)),
      criticalCount: summary.filter((m) => m.status === 'CRITICAL').length,
      lowCount: summary.filter((m) => m.status === 'LOW').length,
      okCount: summary.filter((m) => m.status === 'OK').length,
      unknownCount: summary.filter((m) => m.status === 'UNKNOWN').length,
    };

    res.json({ success: true, data: { summary, totals } });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/reports/gst-summary  ?fy=25-26&month=4
// ============================================
export const getGstSummary = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const fyParam = typeof req.query.fy === 'string' ? req.query.fy : undefined;
    const monthParam =
      typeof req.query.month === 'string' ? parseInt(req.query.month, 10) : undefined;

    const { start, end, fy } = getFyDateRange(fyParam);

    // Narrow to a single month if specified
    let dateStart = start;
    let dateEnd = end;
    if (monthParam && monthParam >= 1 && monthParam <= 12) {
      const parts = fy.split('-');
      const startYr = parseInt(parts[0] || '0', 10) + 2000;
      const endYr = parseInt(parts[1] || '0', 10) + 2000;
      const year = monthParam >= 4 ? startYr : endYr;
      dateStart = new Date(year, monthParam - 1, 1);
      dateEnd = new Date(year, monthParam, 0, 23, 59, 59, 999);
    }

    const invoices = await prisma.invoice.findMany({
      where: { status: 'FINALIZED', invoiceDate: { gte: dateStart, lte: dateEnd } },
      select: {
        id: true,
        invoiceNumber: true,
        invoiceDate: true,
        gstin: true,
        isIntraState: true,
        subtotal: true,
        cgstAmount: true,
        sgstAmount: true,
        igstAmount: true,
        gstAmount: true,
        totalAmount: true,
        customer: { select: { id: true, name: true, gstin: true, state: true } },
        items: {
          select: {
            hsnCode: true,
            productName: true,
            quantity: true,
            unit: true,
            taxableValue: true,
            gstRate: true,
            amount: true,
          },
        },
      },
    });

    // B2B = customer has GSTIN, B2C = no GSTIN
    const b2bInvoices = invoices.filter((i) => i.customer.gstin || i.gstin);
    const b2cInvoices = invoices.filter((i) => !i.customer.gstin && !i.gstin);

    // Group B2B by customer GSTIN
    type B2BBucket = {
      gstin: string;
      customerName: string;
      invoiceCount: number;
      taxableValue: number;
      cgst: number;
      sgst: number;
      igst: number;
      total: number;
    };
    const b2bMap = new Map<string, B2BBucket>();

    for (const inv of b2bInvoices) {
      const gstin = inv.customer.gstin || inv.gstin || 'UNKNOWN';
      const existing = b2bMap.get(gstin);
      if (existing) {
        existing.invoiceCount++;
        existing.taxableValue += inv.subtotal;
        existing.cgst += inv.cgstAmount;
        existing.sgst += inv.sgstAmount;
        existing.igst += inv.igstAmount;
        existing.total += inv.totalAmount;
      } else {
        b2bMap.set(gstin, {
          gstin,
          customerName: inv.customer.name,
          invoiceCount: 1,
          taxableValue: inv.subtotal,
          cgst: inv.cgstAmount,
          sgst: inv.sgstAmount,
          igst: inv.igstAmount,
          total: inv.totalAmount,
        });
      }
    }

    // HSN summary across all invoices
    type HsnBucket = {
      hsnCode: string;
      description: string;
      gstRate: number;
      totalQty: number;
      unit: string;
      taxableValue: number;
      cgst: number;
      sgst: number;
      igst: number;
    };
    const hsnMap = new Map<string, HsnBucket>();

    for (const inv of invoices) {
      for (const item of inv.items) {
        const hsn = item.hsnCode || 'N/A';
        const taxable = item.taxableValue ?? item.amount;
        const cgst = inv.isIntraState ? (taxable * item.gstRate) / 200 : 0;
        const sgst = inv.isIntraState ? (taxable * item.gstRate) / 200 : 0;
        const igst = !inv.isIntraState ? (taxable * item.gstRate) / 100 : 0;

        const existing = hsnMap.get(hsn);
        if (existing) {
          existing.totalQty += item.quantity;
          existing.taxableValue += taxable;
          existing.cgst += cgst;
          existing.sgst += sgst;
          existing.igst += igst;
        } else {
          hsnMap.set(hsn, {
            hsnCode: hsn,
            description: item.productName,
            gstRate: item.gstRate,
            totalQty: item.quantity,
            unit: item.unit,
            taxableValue: taxable,
            cgst,
            sgst,
            igst,
          });
        }
      }
    }

    const totals = invoices.reduce(
      (acc, i) => ({
        invoiceCount: acc.invoiceCount + 1,
        taxableValue: acc.taxableValue + i.subtotal,
        cgst: acc.cgst + i.cgstAmount,
        sgst: acc.sgst + i.sgstAmount,
        igst: acc.igst + i.igstAmount,
        total: acc.total + i.totalAmount,
      }),
      { invoiceCount: 0, taxableValue: 0, cgst: 0, sgst: 0, igst: 0, total: 0 }
    );

    res.json({
      success: true,
      data: {
        financialYear: fy,
        period: { from: dateStart, to: dateEnd },
        b2bSummary: Array.from(b2bMap.values()).map((v) => ({
          ...v,
          taxableValue: r(v.taxableValue),
          cgst: r(v.cgst),
          sgst: r(v.sgst),
          igst: r(v.igst),
          total: r(v.total),
        })),
        b2cCount: b2cInvoices.length,
        hsnSummary: Array.from(hsnMap.values()).map((v) => ({
          ...v,
          totalQty: r(v.totalQty),
          taxableValue: r(v.taxableValue),
          cgst: r(v.cgst),
          sgst: r(v.sgst),
          igst: r(v.igst),
        })),
        totals: {
          ...totals,
          taxableValue: r(totals.taxableValue),
          cgst: r(totals.cgst),
          sgst: r(totals.sgst),
          igst: r(totals.igst),
          total: r(totals.total),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/reports/purchase-summary  ?fy=25-26
// ============================================
export const getPurchaseSummary = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const fyParam = typeof req.query.fy === 'string' ? req.query.fy : undefined;
    const { start, end, fy } = getFyDateRange(fyParam);

    const [monthlyRows, supplierRows] = await Promise.all([
      prisma.$queryRaw<
        Array<{ month: number; poCount: number; totalOrdered: number; totalPaid: number }>
      >`
        SELECT
          EXTRACT(MONTH FROM "orderDate")::int - 1  AS month,
          COUNT(*)::int                              AS "poCount",
          COALESCE(SUM("totalValue"),  0)::float     AS "totalOrdered",
          COALESCE(SUM("paidAmount"),  0)::float     AS "totalPaid"
        FROM "PurchaseOrder"
        WHERE status != 'CANCELLED'
          AND "orderDate" >= ${start}
          AND "orderDate" <= ${end}
        GROUP BY EXTRACT(MONTH FROM "orderDate")
        ORDER BY EXTRACT(MONTH FROM "orderDate")
      `,
      prisma.$queryRaw<
        Array<{ id: string; name: string; poCount: number; totalOrdered: number; totalPaid: number }>
      >`
        SELECT
          s.id,
          s.name,
          COUNT(po.id)::int                           AS "poCount",
          COALESCE(SUM(po."totalValue"),  0)::float   AS "totalOrdered",
          COALESCE(SUM(po."paidAmount"),  0)::float   AS "totalPaid"
        FROM "PurchaseOrder" po
        JOIN "Supplier" s ON s.id = po."supplierId"
        WHERE po.status != 'CANCELLED'
          AND po."orderDate" >= ${start}
          AND po."orderDate" <= ${end}
        GROUP BY s.id, s.name
        ORDER BY SUM(po."totalValue") DESC
        LIMIT 10
      `,
    ]);

    const monthlyMap: Record<number, { poCount: number; totalOrdered: number; totalPaid: number }> = {};
    for (const row of monthlyRows) {
      monthlyMap[row.month] = { poCount: row.poCount, totalOrdered: row.totalOrdered, totalPaid: row.totalPaid };
    }

    const monthly = FY_MONTHS.map((m) => ({
      month: m + 1,
      monthName: MONTH_NAMES[m],
      poCount: monthlyMap[m]?.poCount || 0,
      totalOrdered: r(monthlyMap[m]?.totalOrdered || 0),
      totalPaid: r(monthlyMap[m]?.totalPaid || 0),
    }));

    const topSuppliers = supplierRows.map((s) => ({
      supplier: { id: s.id, name: s.name },
      poCount: s.poCount,
      totalOrdered: r(s.totalOrdered),
      totalPaid: r(s.totalPaid),
      outstanding: r(Math.max(0, s.totalOrdered - s.totalPaid)),
    }));

    res.json({ success: true, data: { financialYear: fy, monthly, topSuppliers } });
  } catch (error) {
    next(error);
  }
};

// ============================================
// GET /api/reports/batch-production  ?fy=25-26
// ============================================
export const getBatchProductionReport = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const fyParam = typeof req.query.fy === 'string' ? req.query.fy : undefined;
    const { start, end, fy } = getFyDateRange(fyParam);

    const batches = await prisma.batchRecord.findMany({
      where: { startDate: { gte: start, lte: end } },
      take: 500,
      select: {
        id: true,
        batchNumber: true,
        status: true,
        qcStatus: true,
        plannedQty: true,
        actualQty: true,
        startDate: true,
        endDate: true,
        formulationId: true,
        formulation: { select: { id: true, name: true, code: true } },
      },
    });

    // Group by formulation
    type FormulationBucket = {
      formulation: { id: string; name: string; code: string };
      batchCount: number;
      completedCount: number;
      qcPassCount: number;
      qcFailCount: number;
      totalPlannedQty: number;
      totalActualQty: number;
      statuses: Record<string, number>;
    };
    const formulationMap = new Map<string, FormulationBucket>();

    for (const batch of batches) {
      const existing = formulationMap.get(batch.formulationId);
      const isCompleted = batch.status === 'COMPLETED';
      const isQcPassed = batch.qcStatus === 'PASSED';
      const isQcFailed = batch.qcStatus === 'FAILED';

      if (existing) {
        existing.batchCount++;
        if (isCompleted) existing.completedCount++;
        if (isQcPassed) existing.qcPassCount++;
        if (isQcFailed) existing.qcFailCount++;
        existing.totalPlannedQty += batch.plannedQty;
        existing.totalActualQty += batch.actualQty || 0;
        existing.statuses[batch.status] = (existing.statuses[batch.status] || 0) + 1;
      } else {
        formulationMap.set(batch.formulationId, {
          formulation: batch.formulation,
          batchCount: 1,
          completedCount: isCompleted ? 1 : 0,
          qcPassCount: isQcPassed ? 1 : 0,
          qcFailCount: isQcFailed ? 1 : 0,
          totalPlannedQty: batch.plannedQty,
          totalActualQty: batch.actualQty || 0,
          statuses: { [batch.status]: 1 },
        });
      }
    }

    const byFormulation = Array.from(formulationMap.values())
      .sort((a, b) => b.batchCount - a.batchCount)
      .map((f) => {
        const qcTotal = f.qcPassCount + f.qcFailCount;
        return {
          formulation: f.formulation,
          batchCount: f.batchCount,
          completedCount: f.completedCount,
          qcPassRate: qcTotal > 0 ? Math.round((f.qcPassCount / qcTotal) * 100) : null,
          avgYieldPercent:
            f.totalPlannedQty > 0
              ? Math.round((f.totalActualQty / f.totalPlannedQty) * 10000) / 100
              : null,
          totalPlannedQty: r(f.totalPlannedQty),
          totalActualQty: r(f.totalActualQty),
          statuses: f.statuses,
        };
      });

    const qcPassTotal = batches.filter((b) => b.qcStatus === 'PASSED').length;
    const qcFailTotal = batches.filter((b) => b.qcStatus === 'FAILED').length;
    const qcReviewed = qcPassTotal + qcFailTotal;

    const overallStats = {
      totalBatches: batches.length,
      completedBatches: batches.filter((b) => b.status === 'COMPLETED').length,
      inProgressBatches: batches.filter(
        (b) => b.status === 'IN_PROGRESS' || b.status === 'QC_PENDING'
      ).length,
      qcPassRate: qcReviewed > 0 ? Math.round((qcPassTotal / qcReviewed) * 100) : null,
    };

    res.json({
      success: true,
      data: { financialYear: fy, overallStats, byFormulation },
    });
  } catch (error) {
    next(error);
  }
};
