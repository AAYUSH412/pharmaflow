export type DosageForm =
  | "TABLET" | "CAPSULE" | "SOFTGEL" | "SYRUP" | "DROPS"
  | "POWDER" | "EFFERVESCENT" | "GUMMY" | "PROTEIN_SUPPLEMENT" | "OTHER";

export interface Product {
  id: string;
  name: string;
  code: string;
  brandName: string | null;
  therapeuticCategory: string | null;
  dosageForm: DosageForm | null;
  description: string | null;
  hsnCode: string | null;
  defaultGstRate: number;
  sellingPrice: number;
  unit: string;
  packSize: string | null;
  shelfLife: number | null;
  storageConditions: string | null;
  fssaiApprovalNo: string | null;
  formulationId: string | null;
  customerId: string | null;
  msdsUrl: string | null;
  coaRequired: boolean;
  minStockLevel: number | null;
  maxStockLevel: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  formulation?: { id: string; name: string; code: string } | null;
  customer?: { id: string; name: string } | null;
  _count?: { inquiryItems: number; quotationItems: number; invoiceItems: number };
}

export interface ProductListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  sortDir?: string;
  dosageForm?: string;
  brandName?: string;
  isActive?: string;
}
