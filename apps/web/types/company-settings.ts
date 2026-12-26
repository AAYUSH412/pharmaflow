export interface TermItem {
  id: number;
  text: string;
}

export interface CompanySettings {
  id: string;
  // ── Identity ──
  name: string;
  legalName: string;
  tagline: string | null;
  logoUrl: string | null;
  // ── Contact ──
  phone: string;
  email: string;
  website: string | null;
  // ── Registered address ──
  address: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
  // ── Tax & Compliance ──
  gstin: string;
  fssaiNo: string;
  pan: string | null;
  tan: string | null;
  stateCode: string;
  // ── Factory address ──
  factoryAddress: string | null;
  factoryAddressLine2: string | null;
  factoryCity: string | null;
  factoryState: string | null;
  factoryPincode: string | null;
  factoryPhone: string | null;
  factoryEmail: string | null;
  // ── Banking ──
  bankName: string | null;
  bankBranch: string | null;
  bankAccount: string | null;
  bankAccountName: string | null;
  bankAccountType: string | null;
  bankIfsc: string | null;
  upiId: string | null;
  // ── Document config ──
  poPrefix: string;
  invoicePrefix: string;
  quotationPrefix: string;
  batchPrefix: string;
  defaultPaymentTerms: string;
  defaultDeliveryTerms: string | null;
  defaultJurisdiction: string;
  authorizedSignatoryName: string;
  authorizedSignatoryTitle: string;
  workingHours: string | null;
  // ── Terms ──
  termsConditions: TermItem[] | null;
  poTermsConditions: TermItem[] | null;
  invoiceTermsConditions: TermItem[] | null;
  quotationTermsConditions: TermItem[] | null;
}
