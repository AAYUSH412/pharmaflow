export type InvoiceStatus = "DRAFT" | "FINALIZED" | "CANCELLED";

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  productId: string | null;
  productName: string;
  hsnCode: string | null;
  spec: string | null;
  make: string | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRate: number;
  amount: number;
  taxableValue: number | null;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customer: {
    id: string;
    name: string;
    contactPerson?: string | null;
    email: string | null;
    phone: string | null;
    city?: string | null;
    state?: string | null;
    gstin?: string | null;
    address?: string | null;
    pincode?: string | null;
  };
  status: InvoiceStatus;
  invoiceDate: string;
  dueDate: string | null;
  subtotal: number;
  discount: number | null;
  shippingCost: number | null;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmount: number;
  isIntraState: boolean;
  placeOfSupply: string | null;
  totalAmount: number;
  roundingAmount: number;
  financialYear: string | null;
  notes: string | null;
  // PDF — pdfUrl holds the blobName; !!pdfUrl means PDF has been generated
  pdfUrl: string | null;
  // eWay bill + dispatch
  eWayBillNo: string | null;
  dispatchDate: string | null;
  vehicleNo: string | null;
  reverseCharge: boolean;
  billingAddress: string | null;
  shippingAddress: string | null;
  // Payment tracking
  paidAmount: number;
  paymentTerm: string | null;
  items?: InvoiceItem[];
  _count?: { items: number };
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  customerId?: string;
  financialYear?: string;
}
