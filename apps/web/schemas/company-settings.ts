import { z } from "zod";
import { INDIAN_STATES } from "@/lib/constants";
import { GSTIN_REGEX } from "@/components/shared/GSTINInput";

const stateValues = INDIAN_STATES as unknown as [string, ...string[]];

const termItemSchema = z.object({
  id: z.number(),
  text: z.string().min(1, "Term text is required").max(500),
});

const optStr = z.string().max(200).optional().or(z.literal(""));

export const companySettingsSchema = z.object({
  // ── Identity ──
  name: z.string().min(1, "Company name is required").max(200),
  legalName: z.string().min(1, "Legal name is required").max(200),
  tagline: optStr,
  // ── Contact ──
  phone: z.string().min(1, "Phone is required").max(20),
  email: z.union([z.string().email("Enter a valid email"), z.literal("")]),
  website: optStr,
  // ── Registered address ──
  address: z.string().min(1, "Address is required").max(500),
  addressLine2: z.string().max(200).optional().or(z.literal("")),
  city: z.string().min(1, "City is required").max(100),
  state: z.enum(stateValues, { errorMap: () => ({ message: "Select a state" }) }),
  pincode: z.string().regex(/^\d{6}$/, "Pincode must be 6 digits"),
  // ── Tax ──
  gstin: z.union([
    z.string().regex(GSTIN_REGEX, "Invalid GSTIN format"),
    z.literal(""),
  ]),
  fssaiNo: z.string().max(50).optional().or(z.literal("")),
  pan: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Invalid PAN format").optional().or(z.literal("")),
  tan: optStr,
  stateCode: z.string().min(1, "State code required").max(5),
  // ── Factory ──
  factoryAddress: z.string().max(500).optional().or(z.literal("")),
  factoryAddressLine2: z.string().max(200).optional().or(z.literal("")),
  factoryCity: z.string().max(100).optional().or(z.literal("")),
  factoryState: z.enum(stateValues).optional().nullable(),
  factoryPincode: z.string().regex(/^\d{6}$/, "Pincode must be 6 digits").optional().or(z.literal("")),
  factoryPhone: z.string().max(20).optional().or(z.literal("")),
  factoryEmail: z.union([z.string().email("Enter a valid email"), z.literal("")]).optional(),
  // ── Banking ──
  bankName: optStr,
  bankBranch: optStr,
  bankAccount: optStr,
  bankAccountName: optStr,
  bankAccountType: optStr,
  bankIfsc: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC format").optional().or(z.literal("")),
  upiId: optStr,
  // ── Document config ──
  poPrefix: z.string().min(1, "PO prefix required").max(20),
  invoicePrefix: z.string().min(1, "Invoice prefix required").max(20),
  quotationPrefix: z.string().min(1, "Quotation prefix required").max(20),
  batchPrefix: z.string().min(1, "Batch prefix required").max(20),
  defaultPaymentTerms: z.string().max(200).optional().or(z.literal("")),
  defaultDeliveryTerms: z.string().max(200).optional().or(z.literal("")),
  defaultJurisdiction: z.string().max(300).optional().or(z.literal("")),
  authorizedSignatoryName: z.string().max(100).optional().or(z.literal("")),
  authorizedSignatoryTitle: z.string().max(100).optional().or(z.literal("")),
  workingHours: optStr,
  // ── Terms arrays ──
  termsConditions: z.array(termItemSchema).optional(),
  poTermsConditions: z.array(termItemSchema).optional(),
  invoiceTermsConditions: z.array(termItemSchema).optional(),
  quotationTermsConditions: z.array(termItemSchema).optional(),
});

export type CompanySettingsFormValues = z.infer<typeof companySettingsSchema>;
