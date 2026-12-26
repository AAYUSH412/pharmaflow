import { z } from "zod";

export const INVOICE_STATUSES = ["DRAFT", "FINALIZED", "CANCELLED"] as const;
export const GST_RATES = [0, 5, 12, 18, 28] as const;

const invoiceItemSchema = z.object({
  productName: z.string().min(1, "Product name is required").max(200),
  productId: z.string().uuid().optional().or(z.literal("")),
  hsnCode: z.string().max(20).optional().or(z.literal("")),
  quantity: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Must be > 0"),
  ),
  unit: z.string().min(1, "Unit is required").max(50),
  unitPrice: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid price" }).min(0, "Must be ≥ 0"),
  ),
  gstRate: z.preprocess(
    (v) => (v === "" || v == null ? 18 : Number(v)),
    z.number().min(0).max(28),
  ),
});

export const invoiceSchema = z.object({
  customerId: z.string().uuid("Select a valid customer"),
  invoiceDate: z.string().min(1, "Invoice date is required"),
  dueDate: z.string().optional().or(z.literal("")),
  discount: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number().min(0),
  ),
  shippingCost: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number().min(0),
  ),
  placeOfSupply: z.string().max(5).optional().or(z.literal("")),
  shippingAddress: z.string().max(500).optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
  reverseCharge: z.boolean().optional(),
  eWayBillNo: z.string().max(50).optional().or(z.literal("")),
  dispatchDate: z.string().optional().or(z.literal("")),
  vehicleNo: z.string().max(30).optional().or(z.literal("")),
  items: z.array(invoiceItemSchema).min(1, "Add at least one line item"),
});

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;
export type InvoiceItemFormValues = z.infer<typeof invoiceItemSchema>;
