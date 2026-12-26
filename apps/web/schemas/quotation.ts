import { z } from "zod";

export const QUOTATION_STATUSES = ["DRAFT", "SENT", "VIEWED", "ACCEPTED", "REJECTED", "EXPIRED"] as const;
export const GST_RATES = [0, 5, 12, 18, 28] as const;

const quotationItemSchema = z.object({
  productName: z.string().min(1, "Product name is required").max(200),
  productId: z.string().uuid().optional().or(z.literal("")),
  quantity: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Must be > 0"),
  ),
  unit: z.string().min(1, "Unit is required").max(50),
  spec: z.string().max(300).optional().or(z.literal("")),
  unitPrice: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid price" }).min(0, "Must be ≥ 0"),
  ),
  gstRate: z.preprocess(
    (v) => (v === "" || v == null ? 18 : Number(v)),
    z.number().min(0).max(28),
  ),
  hsnCode: z.string().max(20).optional().or(z.literal("")),
  make: z.string().max(100).optional().or(z.literal("")),
  notes: z.string().max(300).optional().or(z.literal("")),
});

export const quotationSchema = z.object({
  customerId: z.string().uuid("Select a valid customer"),
  inquiryId: z.string().uuid("Invalid inquiry ID").optional().or(z.literal("")),
  validUntil: z.string().min(1, "Valid until date is required"),
  discount: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number().min(0),
  ),
  shippingCost: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number().min(0),
  ),
  placeOfSupply: z.string().max(5).optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
  items: z.array(quotationItemSchema).min(1, "Add at least one line item"),
});

export type QuotationFormValues = z.infer<typeof quotationSchema>;
export type QuotationItemFormValues = z.infer<typeof quotationItemSchema>;
