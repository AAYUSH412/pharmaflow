export type PaymentType = "RECEIPT" | "PAYMENT";
export type EntityType = "CUSTOMER" | "SUPPLIER";
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "CHEQUE" | "DD" | "UPI" | "CREDIT_CARD" | "OTHER";

export interface Payment {
  id: string;
  paymentNumber: string;
  type: PaymentType;
  entityType: EntityType;
  entityId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod | null;
  referenceNumber: string | null;
  notes: string | null;
  invoiceId: string | null;
  purchaseOrderId: string | null;
  customerId: string | null;
  supplierId: string | null;
  customer: { id: string; name: string } | null;
  supplier: { id: string; name: string } | null;
  invoice: {
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    paidAmount: number;
    dueDate?: string | null;
  } | null;
  purchaseOrder: {
    id: string;
    poNumber: string;
    totalValue: number | null;
    paidAmount: number;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentListParams {
  page?: number;
  limit?: number;
  type?: string;
  entityType?: string;
  entityId?: string;
  customerId?: string;
  supplierId?: string;
  invoiceId?: string;
  purchaseOrderId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

// Unpaid invoice returned from GET /payments/customer/:id
export interface UnpaidInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  totalAmount: number;
  paidAmount: number;
  outstanding: number;
  isOverdue: boolean;
  status: string;
}

// Unpaid PO returned from GET /payments/supplier/:id
export interface UnpaidPO {
  id: string;
  poNumber: string;
  orderDate: string;
  expectedDate: string | null;
  totalValue: number | null;
  subtotal: number;
  paidAmount: number;
  outstanding: number;
  status: string;
}

export interface CustomerPaymentSummary {
  customer: { id: string; name: string };
  summary: {
    totalInvoiced: number;
    totalPaid: number;
    totalOutstanding: number;
    unpaidInvoiceCount: number;
  };
  unpaidInvoices: UnpaidInvoice[];
  payments: Payment[];
}

export interface SupplierPaymentSummary {
  supplier: { id: string; name: string };
  summary: {
    totalOrdered: number;
    totalPaid: number;
    totalOutstanding: number;
    unpaidPOCount: number;
  };
  unpaidPOs: UnpaidPO[];
  payments: Payment[];
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH:          "Cash",
  BANK_TRANSFER: "Bank Transfer",
  CHEQUE:        "Cheque",
  DD:            "Demand Draft",
  UPI:           "UPI",
  CREDIT_CARD:   "Credit Card",
  OTHER:         "Other",
};
