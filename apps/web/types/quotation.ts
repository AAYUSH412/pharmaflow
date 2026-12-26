export type QuotationStatus = "DRAFT" | "SENT" | "VIEWED" | "ACCEPTED" | "REJECTED" | "EXPIRED";

export interface QuotationItem {
  id: string;
  quotationId: string;
  productId: string | null;
  productName: string;
  quantity: number;
  unit: string;
  spec: string | null;
  unitPrice: number;
  gstRate: number;
  amount: number;
  taxableValue: number;
  hsnCode: string | null;
  make: string | null;
  notes: string | null;
  createdAt: string;
}

export interface Quotation {
  id: string;
  quotationNumber: string;
  customerId: string;
  inquiryId: string | null;
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    city: string | null;
    state?: string | null;
  };
  inquiry?: { id: string; inquiryNumber: string; subject: string } | null;
  invoice?: { id: string; invoiceNumber: string; status: string } | null;
  status: QuotationStatus;
  validUntil: string;
  subtotal: number;
  discount: number | null;
  shippingCost: number | null;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmount: number;
  isIntraState: boolean;
  placeOfSupply: string;
  totalValue: number;
  financialYear: string;
  notes: string | null;
  pdfUrl?: string | null;
  items?: QuotationItem[];
  _count?: { items: number };
  createdAt: string;
  updatedAt: string;
}

export interface QuotationListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  customerId?: string;
}

export const QUOTATION_VALID_TRANSITIONS: Record<QuotationStatus, QuotationStatus[]> = {
  DRAFT: ["SENT"],
  SENT: ["VIEWED", "EXPIRED"],
  VIEWED: ["ACCEPTED", "REJECTED", "EXPIRED"],
  ACCEPTED: [],
  REJECTED: [],
  EXPIRED: [],
};
