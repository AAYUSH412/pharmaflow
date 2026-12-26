import { z } from "zod";

export const PO_STATUSES = [
  "DRAFT", "SENT", "CONFIRMED", "PARTIAL_DELIVERY", "COMPLETED", "CANCELLED",
] as const;

export const GST_RATES = [0, 5, 12, 18, 28] as const;

export const TRANSPORT_MODES = ["ROAD", "RAIL", "AIR", "SHIP", "MULTIMODAL"] as const;

const poItemSchema = z.object({
  rawMaterialId: z.string().uuid().optional().or(z.literal("")),
  productName: z.string().min(1, "Product/material name is required").max(200),
  hsnCode: z.string().max(20).optional().or(z.literal("")),
  spec: z.string().max(300).optional().or(z.literal("")),
  make: z.string().max(100).optional().or(z.literal("")),
  quantity: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Must be > 0"),
  ),
  unit: z.string().min(1, "Unit is required").max(50),
  unitPrice: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid price" }).positive("Must be > 0"),
  ),
  gstRate: z.preprocess(
    (v) => (v === "" || v == null ? 12 : Number(v)),
    z.number().min(0).max(28),
  ),
});

export const purchaseOrderSchema = z.object({
  supplierId: z.string().uuid("Select a valid supplier"),
  expectedDate: z.string().optional().or(z.literal("")),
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
  isReverseCharge: z.boolean().optional(),
  transportName: z.string().max(100).optional().or(z.literal("")),
  transportMode: z.string().max(20).optional().or(z.literal("")),
  transportVehicleNo: z.string().max(30).optional().or(z.literal("")),
  eWayBillNo: z.string().max(50).optional().or(z.literal("")),
  items: z.array(poItemSchema).min(1, "Add at least one line item"),
});

export type POFormValues = z.infer<typeof purchaseOrderSchema>;
export type POItemFormValues = z.infer<typeof poItemSchema>;
