export type DocumentType =
  | "SUPPLIER"
  | "CUSTOMER"
  | "COA"
  | "TEST_REPORT"
  | "QUOTATION"
  | "PURCHASE_ORDER"
  | "INVOICE"
  | "PACKING_SLIP"
  | "CERTIFICATE"
  | "MSDS"
  | "OTHER";

export const DOCUMENT_TYPES: DocumentType[] = [
  "SUPPLIER", "CUSTOMER", "COA", "TEST_REPORT", "QUOTATION",
  "PURCHASE_ORDER", "INVOICE", "PACKING_SLIP", "CERTIFICATE", "MSDS", "OTHER",
];

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  SUPPLIER: "Supplier Doc",
  CUSTOMER: "Customer Doc",
  COA: "COA",
  TEST_REPORT: "Test Report",
  QUOTATION: "Quotation",
  PURCHASE_ORDER: "Purchase Order",
  INVOICE: "Invoice",
  PACKING_SLIP: "Packing Slip",
  CERTIFICATE: "Certificate",
  MSDS: "MSDS",
  OTHER: "Other",
};

export interface DocumentRecord {
  id: string;
  name: string;
  type: DocumentType;
  category?: string | null;
  description?: string | null;
  fileUrl: string;
  fileSize?: number | null;
  mimeType?: string | null;
  supplierId?: string | null;
  supplier?: { id: string; name: string } | null;
  customerId?: string | null;
  customer?: { id: string; name: string } | null;
  batchId?: string | null;
  batch?: { id: string; batchNumber: string } | null;
  tags?: string[] | null;
  isPublic: boolean;
  expiresAt?: string | null;
  daysUntilExpiry?: number | null;
  uploadedBy?: string | null;
  uploader?: { id: string; firstName: string; lastName: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentListParams {
  page?: number;
  limit?: number;
  search?: string;
  type?: string;
  supplierId?: string;
  customerId?: string;
  batchId?: string;
  tags?: string;
}
