export type CustomerType = "REGULAR" | "DISTRIBUTOR" | "RETAILER" | "EXPORT";

export interface Customer {
  id: string;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  gstin: string | null;
  pan: string | null;
  drugLicenseNo: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  shippingAddress: string | null;
  shippingCity: string | null;
  shippingState: string | null;
  shippingPincode: string | null;
  paymentTerms: number | null;
  creditLimit: number | null;
  outstandingBalance?: number;
  customerType: CustomerType | null;
  rating: number | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  sortDir?: string;
  isActive?: string;
  customerType?: string;
}

export interface OutstandingBuckets {
  current: number;   // 0-30 days
  days31_60: number;
  days61_90: number;
  days90Plus: number;
}

export interface OutstandingData {
  totalOutstanding: number;
  buckets?: OutstandingBuckets;
  invoices?: Array<{
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
    dueDate: string;
    daysOverdue: number;
    status: string;
  }>;
}
