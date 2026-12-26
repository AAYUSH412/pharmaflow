export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const MAX_UPLOAD_SIZE_MB = 10;
export const MAX_PACKAGING_UPLOAD_SIZE_MB = 50;
export const PDF_RATE_LIMIT_PER_MIN = 5;

export const ROLES = ["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS", "VIEWER"] as const;
export type Role = (typeof ROLES)[number];

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu and Kashmir", "Ladakh",
] as const;

export const PAYMENT_METHODS = ["CASH", "BANK_TRANSFER", "UPI", "CHEQUE", "NEFT", "RTGS"] as const;
export const DOSAGE_FORMS = [
  "TABLET", "CAPSULE", "SOFTGEL", "SYRUP", "DROPS", "POWDER",
  "EFFERVESCENT", "GUMMY", "PROTEIN_SUPPLEMENT", "OTHER",
] as const;
