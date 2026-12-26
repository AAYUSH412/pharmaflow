import { z } from "zod";

export const INQUIRY_STATUSES = [
  "NEW", "CONTACTED", "QUOTATION_SENT", "NEGOTIATING",
  "CONFIRMED", "CLOSED_WON", "CLOSED_LOST",
] as const;

export const INQUIRY_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const INQUIRY_SOURCES = ["CALL", "EMAIL", "WEBSITE", "REFERRAL", "TRADE_SHOW", "OTHER"] as const;

export const FOLLOW_UP_TYPES = ["CALL", "EMAIL", "MEETING", "STATUS_UPDATE"] as const;

export const INQUIRY_UNITS = [
  "kg", "g", "mg", "L", "mL", "pcs", "strips",
  "tablets", "capsules", "bottles", "boxes", "units",
] as const;

const inquiryItemSchema = z.object({
  productName: z.string().min(1, "Product name is required").max(200),
  quantity: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Quantity must be positive"),
  ),
  unit: z.string().min(1, "Unit is required").max(50),
  targetPrice: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().min(0).optional().nullable(),
  ),
  notes: z.string().max(500).optional().or(z.literal("")),
});

export const inquirySchema = z.object({
  customerId: z.string().uuid("Select a valid customer"),
  subject: z.string().min(1, "Subject is required").max(300),
  description: z.string().max(2000).optional().or(z.literal("")),
  status: z.enum(INQUIRY_STATUSES).default("NEW"),
  priority: z.enum(INQUIRY_PRIORITIES).default("MEDIUM"),
  source: z.enum(INQUIRY_SOURCES).default("CALL"),
  expectedDate: z.string().optional().nullable(),
  items: z.array(inquiryItemSchema).min(1, "Add at least one item"),
});

export type InquiryFormValues = z.infer<typeof inquirySchema>;
export type InquiryItemFormValues = z.infer<typeof inquiryItemSchema>;
