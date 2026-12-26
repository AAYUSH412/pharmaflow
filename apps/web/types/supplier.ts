export interface Supplier {
  id: string;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  gstin: string | null;
  pan: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  paymentTerms: number | null;
  creditLimit: number | null;
  rating: number | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  sortDir?: string;
  isActive?: string;
}
