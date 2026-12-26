// ── Revenue ─────────────────────────────────────────────────────────────────
export interface RevenueMonthly {
  month: number;
  monthName: string;
  invoiceCount: number;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
}

export interface RevenueTotals {
  invoiceCount: number;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
}

export interface RevenueReport {
  financialYear: string;
  monthly: RevenueMonthly[];
  totals: RevenueTotals;
}

// ── GST Summary (GSTR1) ──────────────────────────────────────────────────────
export interface GstB2BRow {
  gstin: string;
  customerName: string;
  invoiceCount: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface GstHsnRow {
  hsnCode: string;
  description: string;
  gstRate: number;
  totalQty: number;
  unit: string;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
}

export interface GstTotals {
  invoiceCount: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface GstReport {
  financialYear: string;
  period: { from: string; to: string };
  b2bSummary: GstB2BRow[];
  b2cCount: number;
  hsnSummary: GstHsnRow[];
  totals: GstTotals;
}

// ── Top Customers ─────────────────────────────────────────────────────────────
export interface TopCustomerRow {
  customer: { id: string; name: string; city: string | null };
  invoiceCount: number;
  totalInvoiced: number;
  totalPaid: number;
  outstanding: number;
}

export interface TopCustomersReport {
  financialYear: string;
  customers: TopCustomerRow[];
}

// ── Top Products ──────────────────────────────────────────────────────────────
export interface TopProductRow {
  productName: string;
  hsnCode: string | null;
  unit: string;
  totalQty: number;
  totalValue: number;
  lineCount: number;
}

export interface TopProductsReport {
  financialYear: string;
  products: TopProductRow[];
}

// ── Stock Summary ─────────────────────────────────────────────────────────────
export interface StockSummaryRow {
  id: string;
  name: string;
  code: string;
  category: string | null;
  unit: string;
  currentStock: number;
  minStockLevel: number | null;
  maxStockLevel: number | null;
  unitPrice: number | null;
  stockValue: number;
  status: "OK" | "LOW" | "CRITICAL" | "UNKNOWN";
}

export interface StockTotals {
  totalMaterials: number;
  totalStockValue: number;
  criticalCount: number;
  lowCount: number;
  okCount: number;
  unknownCount: number;
}

export interface StockSummaryReport {
  summary: StockSummaryRow[];
  totals: StockTotals;
}

// ── Purchase Summary ──────────────────────────────────────────────────────────
export interface PurchaseMonthly {
  month: number;
  monthName: string;
  poCount: number;
  totalOrdered: number;
  totalPaid: number;
}

export interface TopSupplierRow {
  supplier: { id: string; name: string };
  poCount: number;
  totalOrdered: number;
  totalPaid: number;
  outstanding: number;
}

export interface PurchaseSummaryReport {
  financialYear: string;
  monthly: PurchaseMonthly[];
  topSuppliers: TopSupplierRow[];
}

// ── Batch Production ──────────────────────────────────────────────────────────
export interface BatchByFormulation {
  formulation: { id: string; name: string; code: string };
  batchCount: number;
  completedCount: number;
  qcPassRate: number | null;
  avgYieldPercent: number | null;
  totalPlannedQty: number;
  totalActualQty: number;
  statuses: Record<string, number>;
}

export interface BatchOverallStats {
  totalBatches: number;
  completedBatches: number;
  inProgressBatches: number;
  qcPassRate: number | null;
}

export interface BatchProductionReport {
  financialYear: string;
  overallStats: BatchOverallStats;
  byFormulation: BatchByFormulation[];
}
