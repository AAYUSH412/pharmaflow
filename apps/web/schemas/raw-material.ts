import { z } from "zod";

export const STOCK_MOVEMENT_TYPES = [
  "IN_PURCHASE", "IN_RETURN", "IN_ADJUSTMENT",
  "OUT_PRODUCTION", "OUT_SALES", "OUT_DAMAGE", "OUT_ADJUSTMENT",
] as const;

export const STOCK_MOVEMENT_LABELS: Record<string, string> = {
  IN_PURCHASE:    "Purchase Receipt",
  IN_RETURN:      "Customer Return",
  IN_ADJUSTMENT:  "Stock Adjustment (In)",
  OUT_PRODUCTION: "Production Use",
  OUT_SALES:      "Sales Dispatch",
  OUT_DAMAGE:     "Damage/Expiry Write-off",
  OUT_ADJUSTMENT: "Stock Adjustment (Out)",
};

export const rawMaterialSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  code: z.string().max(50).optional().or(z.literal("")),
  category: z.string().max(100).optional().or(z.literal("")),
  unit: z.string().min(1, "Unit is required").max(30),
  hsnCode: z.string().max(20).optional().or(z.literal("")),
  defaultGstRate: z.preprocess(
    (v) => (v === "" || v == null ? 18 : Number(v)),
    z.number().min(0).max(28).default(18),
  ),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  unitPrice: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().positive().optional(),
  ),
  currentStock: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number().min(0).default(0),
  ),
  minStockLevel: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().min(0).optional(),
  ),
  maxStockLevel: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().min(0).optional(),
  ),
  description: z.string().max(1000).optional().or(z.literal("")),
  specifications: z.string().max(2000).optional().or(z.literal("")),
  storageConditions: z.string().max(500).optional().or(z.literal("")),
  shelfLife: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().int().positive().optional(),
  ),
});

export const adjustStockSchema = z.object({
  quantity: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Must be > 0"),
  ),
  type: z.enum(STOCK_MOVEMENT_TYPES, { required_error: "Select movement type" }),
  unit: z.string().max(30).optional().or(z.literal("")),
  reference: z.string().max(100).optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
});

export type RawMaterialFormValues = z.infer<typeof rawMaterialSchema>;
export type AdjustStockFormValues = z.infer<typeof adjustStockSchema>;
