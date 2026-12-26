export interface DashboardStats {
  totalSuppliers: number;
  totalCustomers: number;
  totalProducts: number;
  activePurchaseOrders: number;
  batchesInProgress: number;
  pendingInvoiceCount: number;
  lowStockCount: number;
  totalReceivables: number;
  totalPayables: number;
}

export interface ActivityUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface RecentActivityItem {
  id: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "STATUS_CHANGE";
  entity: string;
  entityId: string;
  changes: unknown;
  ipAddress: string | null;
  createdAt: string;
  user: ActivityUser;
}

export interface LowStockItem {
  id: string;
  name: string;
  code: string;
  unit: string;
  currentStock: number;
  minStockLevel: number;
  deficit: number;
}

export interface OverdueInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  daysOverdue: number;
  outstanding: number;
  customer: { id: string; name: string };
}

export interface ExpiringDocument {
  id: string;
  name: string;
  type: string;
  expiresAt: string;
  supplierId: string | null;
  customerId: string | null;
}

export interface StalePO {
  id: string;
  poNumber: string;
  status: string;
  updatedAt: string;
  supplier: { id: string; name: string };
}

export interface ExpiringQuotation {
  id: string;
  quotationNumber: string;
  validUntil: string;
  daysLeft: number;
  customer: { id: string; name: string };
}

export interface ApproachingInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  outstanding: number;
  daysUntilDue: number;
  customer: { id: string; name: string };
}

export interface StuckBatch {
  id: string;
  batchNumber: string;
  qcStatus: string;
  updatedAt: string;
  daysStuck: number;
  formulation: { id: string; name: string };
}

export interface CreditLimitExceededCustomer {
  id: string;
  name: string;
  creditLimit: number;
  outstanding: number;
  excess: number;
}

export interface EquipmentAlert {
  id: string;
  name: string;
  code: string;
  status: string;
  location: string | null;
  nextCalibrationDue?: string | null;
  nextMaintenanceDue?: string | null;
  daysOverdue?: number;
  daysUntilDue?: number;
}

export interface OverdueDeliveryPO {
  id: string;
  poNumber: string;
  status: string;
  expectedDate: string;
  daysOverdue: number;
  supplier: { id: string; name: string };
}

export interface StalledBatch {
  id: string;
  batchNumber: string;
  updatedAt: string;
  daysStalled: number;
  formulation: { id: string; name: string };
}

export interface LowYieldBatch {
  id: string;
  batchNumber: string;
  plannedQty: number;
  actualQty: number;
  yieldPct: number;
  status: string;
  formulation: { id: string; name: string };
}

export interface ExpiredDocument {
  id: string;
  name: string;
  type: string;
  expiresAt: string;
  daysExpired: number;
  supplierId: string | null;
  customerId: string | null;
}

export interface AlertsSummary {
  lowStockCount: number;
  overdueInvoiceCount: number;
  expiringDocumentCount: number;
  stalePOCount: number;
  expiringQuotationCount: number;
  approachingInvoiceCount: number;
  stuckBatchCount: number;
  creditLimitExceededCount: number;
  calibrationOverdueCount: number;
  maintenanceOverdueCount: number;
  calibrationApproachingCount: number;
  deliveryOverduePOCount: number;
  stalledBatchCount: number;
  lowYieldBatchCount: number;
  expiredDocumentCount: number;
}

export interface DashboardAlerts {
  lowStock: LowStockItem[];
  overdueInvoices: OverdueInvoice[];
  expiringDocuments: ExpiringDocument[];
  stalePOs: StalePO[];
  expiringQuotations: ExpiringQuotation[];
  approachingInvoices: ApproachingInvoice[];
  stuckBatches: StuckBatch[];
  creditLimitExceeded: CreditLimitExceededCustomer[];
  calibrationOverdue: EquipmentAlert[];
  maintenanceOverdue: EquipmentAlert[];
  calibrationApproaching: EquipmentAlert[];
  deliveryOverduePOs: OverdueDeliveryPO[];
  stalledBatches: StalledBatch[];
  lowYieldBatches: LowYieldBatch[];
  expiredDocuments: ExpiredDocument[];
  summary: AlertsSummary;
}

export interface MonthlyRevenuePoint {
  month: number;
  monthName: string;
  revenue: number;
}

export interface FinancialSummary {
  financialYear: string;
  receivables: {
    totalInvoiced: number;
    totalCollected: number;
    outstanding: number;
    invoiceCount: number;
    receiptCount: number;
  };
  payables: {
    totalOrdered: number;
    totalPaid: number;
    outstanding: number;
    poCount: number;
    paymentCount: number;
  };
}
