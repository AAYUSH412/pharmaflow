import { z } from "zod";
import { GSTIN_REGEX } from "@/components/shared/GSTINInput";
import { INDIAN_STATES } from "@/lib/constants";

const stateValues = INDIAN_STATES as unknown as [string, ...string[]];

function optionalInt(min?: number, max?: number) {
  return z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z
      .number({ invalid_type_error: "Enter a valid number" })
      .int("Must be a whole number")
      .min(min ?? 0, `Must be at least ${min ?? 0}`)
      .max(max ?? Infinity, max ? `Must be at most ${max}` : undefined)
      .optional()
      .nullable(),
  );
}

function optionalFloat(min?: number) {
  return z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z
      .number({ invalid_type_error: "Enter a valid amount" })
      .min(min ?? 0, `Must be at least ${min ?? 0}`)
      .optional()
      .nullable(),
  );
}

export const CUSTOMER_TYPES = ["REGULAR", "DISTRIBUTOR", "RETAILER", "EXPORT"] as const;

export const customerSchema = z.object({
  // ── Basic ──
  name: z.string().min(1, "Customer name is required").max(200),
  contactPerson: z.string().max(100).optional(),
  email: z
    .union([z.string().email("Enter a valid email address"), z.literal("")])
    .optional(),
  phone: z.string().max(20).optional(),
  customerType: z.enum(CUSTOMER_TYPES).optional().nullable(),

  // ── Tax & Compliance ──
  gstin: z
    .union([z.string().regex(GSTIN_REGEX, "Invalid GSTIN format"), z.literal("")])
    .optional(),
  pan: z
    .union([z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Invalid PAN format"), z.literal("")])
    .optional(),
  drugLicenseNo: z.string().max(50).optional(),

  // ── Billing address ──
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  state: z.enum(stateValues).optional().nullable(),
  pincode: z
    .string()
    .regex(/^\d{6}$/, "Pincode must be 6 digits")
    .optional()
    .or(z.literal("")),

  // ── Shipping address ──
  shippingAddress: z.string().max(500).optional(),
  shippingCity: z.string().max(100).optional(),
  shippingState: z.enum(stateValues).optional().nullable(),
  shippingPincode: z
    .string()
    .regex(/^\d{6}$/, "Pincode must be 6 digits")
    .optional()
    .or(z.literal("")),

  // ── Business terms ──
  paymentTerms: optionalInt(0, 365),
  creditLimit: optionalFloat(0),
  rating: optionalInt(1, 5),

  // ── Notes ──
  notes: z.string().max(2000).optional(),
});

export type CustomerFormValues = z.infer<typeof customerSchema>;
