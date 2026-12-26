export type POStatus =
  | "DRAFT"
  | "SENT"
  | "CONFIRMED"
  | "PARTIAL_DELIVERY"
  | "COMPLETED"
  | "CANCELLED";

export interface POItem {
  id: string;
  purchaseOrderId: string;
  rawMaterialId: string | null;
  productName: string;
  hsnCode: string | null;
  spec: string | null;
  make: string | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRate: number;
  taxableValue: number | null;
  amount: number;
  receivedQty: number;
  createdAt: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplier: {
    id: string;
    name: string;
    contactPerson: string | null;
    email: string | null;
    phone: string | null;
    gstin?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
  };
  status: POStatus;
  orderDate: string;
  expectedDate: string | null;
  subtotal: number;
  totalValue: number | null;
  discount: number | null;
  shippingCost: number | null;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmount: number;
  isIntraState: boolean;
  placeOfSupply: string | null;
  notes: string | null;
  pdfUrl: string | null;
  transportName: string | null;
  transportMode: string | null;
  transportVehicleNo: string | null;
  eWayBillNo: string | null;
  isReverseCharge: boolean;
  supplierGstin: string | null;
  paidAmount: number;
  items?: POItem[];
  _count?: { payments: number };
  createdAt: string;
  updatedAt: string;
}

export interface POListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  supplierId?: string;
}

// Matches backend VALID_PO_TRANSITIONS exactly.
// PARTIAL_DELIVERY and COMPLETED are only reachable via the /receive endpoint — not via status transitions.
export const PO_VALID_TRANSITIONS: Record<POStatus, POStatus[]> = {
  DRAFT:            ["SENT", "CANCELLED"],
  SENT:             ["CONFIRMED", "CANCELLED"],
  CONFIRMED:        ["CANCELLED"],
  PARTIAL_DELIVERY: [],
  COMPLETED:        [],
  CANCELLED:        [],
};
