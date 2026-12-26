// ============================================================================
// CORE TYPES
// ============================================================================

export interface GstConfig {
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  splitGst: boolean;
}

export interface InvoiceItem {
  id: string;
  productName: string;
  quantity: number;
  unit: string;
  spec: string | null;
  unitPrice: number;
  gstRate: number;
  amount: number;
  hsnCode: string | null;
  taxableValue: number | null;
  make: string | null;
  // Per-item GST split (for table display)
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  // Nutraceutical compliance fields
  batchNo?: string | null;
  mfgDate?: Date | string | null;
  expDate?: Date | string | null;
  mrp?: number | null;
}

export interface Customer {
  id?: string;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  gstin: string | null;
  pan?: string | null;
}

export interface Supplier {
  id?: string;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  gstin: string | null;
  pan?: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  website?: string | null;
}

// ============================================================================
// COMPANY SETTINGS
// ============================================================================

export interface CompanySettings {
  name: string;
  legalName: string;
  tagline?: string | null;
  address: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  website?: string | null;
  gstin: string;
  fssaiNo?: string | null;
  factoryAddress?: string | null;
  factoryAddressLine2?: string | null;
  factoryCity?: string | null;
  factoryState?: string | null;
  factoryPincode?: string | null;
  factoryPhone?: string | null;
  factoryEmail?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  bankAccountName?: string | null;
  bankIfsc?: string | null;
  bankBranch?: string | null;
  bankAccountType?: string | null;
  upiId?: string | null;
  termsConditions?: Array<{ id: number; text: string }> | null;
  invoiceTermsConditions?: Array<{ id: number; text: string }> | null;
  quotationTermsConditions?: Array<{ id: number; text: string }> | null;
  poTermsConditions?: Array<{ id: number; text: string }> | null;
  authorizedSignatoryName?: string | null;
  authorizedSignatoryTitle?: string | null;
  logoUrl?: string | null;
  gstConfig?: GstConfig | null;
  defaultPaymentTerms?: string | null;
  defaultJurisdiction?: string | null;
  workingHours?: string | null;
  dlNo?: string | null;
  disclaimerText?: string | null;
  certifications?: string | null;
}

// ============================================================================
// INVOICE PDF DATA
// ============================================================================

export interface InvoicePDFData {
  invoiceNumber: string;
  invoiceDate: Date | string;
  customer: Customer;
  items: InvoiceItem[];

  // Totals
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  discount?: number | null;
  shippingCost?: number | null;
  roundingAmount?: number | null;
  dueDate?: Date | string | null;

  // GST Configuration
  isIntraState: boolean;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cgstRate: number;
  sgstRate: number;
  igstRate?: number;

  // GST-specific fields
  reverseCharge: boolean;
  eWayBillNo: string | null;
  dispatchDate: Date | string | null;
  vehicleNo: string | null;

  // Address snapshots
  billingAddress: string | null;
  shippingAddress: string | null;

  // Additional fields
  notes: string | null;
  placeOfSupply?: string | null;
  financialYear?: string | null;
  customerStateCode?: string | null;

  // Per-rate GST breakdown for PDF display
  gstBreakdowns?: GSTRateBreakdown[];

  // Company settings for rendering
  companySettings: CompanySettings;
}

// ============================================================================
// PURCHASE ORDER PDF DATA
// ============================================================================

export interface GSTRateBreakdown {
  rate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
}

export interface POItem {
  id: string;
  productName: string;
  make?: string | null;
  hsnCode?: string | null;
  spec?: string | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRate: number;
  taxableValue: number;
  amount: number;
  // Per-item GST split (for table display)
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
}

export interface PurchaseOrderPDFData {
  poNumber: string;
  poDate: Date | string;
  expectedDate?: Date | string | null;
  supplier: Supplier;
  items: POItem[];

  // Totals
  subtotal: number;
  discount?: number | null;
  shippingCost?: number | null;
  totalAmount: number;

  // GST Configuration
  isIntraState: boolean;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cgstRate: number;
  sgstRate: number;
  gstBreakdowns: GSTRateBreakdown[];

  // Additional fields
  paymentTerm?: string | null;
  transportOption?: string | null;
  remark?: string | null;
  placeOfSupply?: string | null;
  eWayBillNo?: string | null;
  isReverseCharge?: boolean;

  // Company settings for rendering
  companySettings: CompanySettings;
}

// ============================================================================
// QUOTATION PDF DATA
// ============================================================================

export interface QuotationPDFData {
  quotationNumber: string;
  quotationDate: Date | string;
  validUntil: Date | string;
  customer: Customer;
  items: InvoiceItem[];

  // Totals
  subtotal: number;
  gstAmount: number;
  totalValue: number;
  discount?: number | null;
  shippingCost?: number | null;

  // GST Configuration
  isIntraState: boolean;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cgstRate: number;
  sgstRate: number;
  igstRate?: number;

  // Per-rate GST breakdown
  gstBreakdowns?: GSTRateBreakdown[];

  // Additional fields
  notes: string | null;
  placeOfSupply?: string | null;
  inquiryNumber?: string | null;

  // Company settings for rendering
  companySettings: CompanySettings;
}

// ============================================================================
// SHARED COMPONENT PROPS
// ============================================================================

export interface CompanyHeaderProps {
  companySettings: CompanySettings;
  tagline?: string;
}

export interface PartyBoxProps {
  title: string;
  name: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  gstin?: string | null;
  phone?: string | null;
  email?: string | null;
  contactPerson?: string | null;
}

export interface BankDetailsProps {
  companySettings: CompanySettings;
}

export interface TermsSectionProps {
  terms: Array<{ id: number; text: string }> | null;
}

export interface SignatureBoxProps {
  companySettings: CompanySettings;
  date?: Date | string;
}

export interface FooterProps {
  message?: string;
}

// ============================================================================
// PRIMITIVE COMPONENT PROPS
// ============================================================================

export interface BoxProps {
  children: React.ReactNode;
  style?: React.CSSProperties;
  borderWidth?: number;
  borderColor?: string;
  padding?: number;
  flex?: number | string;
  width?: number | string;
  height?: number | string;
}

export interface RowProps {
  label: string;
  value: string | number;
  labelWidth?: number;
  labelStyle?: React.CSSProperties;
  valueStyle?: React.CSSProperties;
  style?: React.CSSProperties;
}

export interface TextProps {
  children: React.ReactNode;
  style?: React.CSSProperties;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
}

export interface DividerProps {
  color?: string;
  width?: number;
  style?: React.CSSProperties;
}
