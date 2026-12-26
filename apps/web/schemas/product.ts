import { z } from "zod";
import { DOSAGE_FORMS } from "@/lib/constants";

const dosageValues = DOSAGE_FORMS as unknown as [string, ...string[]];

function optionalNum(min?: number) {
  return z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number({ invalid_type_error: "Enter a valid number" })
      .min(min ?? 0)
      .optional()
      .nullable(),
  );
}

export const productSchema = z.object({
  name: z.string().min(1, "Product name is required").max(200),
  code: z.string().max(50).optional().or(z.literal("")),
  brandName: z.string().max(100).optional().or(z.literal("")),
  therapeuticCategory: z.string().max(100).optional().or(z.literal("")),
  dosageForm: z.enum(dosageValues).optional().nullable(),
  description: z.string().max(2000).optional().or(z.literal("")),
  hsnCode: z.string().max(20).optional().or(z.literal("")),
  defaultGstRate: z.preprocess(
    (v) => (v === "" || v == null ? 12 : Number(v)),
    z.number().min(0).max(28),
  ),
  sellingPrice: optionalNum(0),
  unit: z.string().max(50).optional().or(z.literal("")),
  packSize: z.string().max(100).optional().or(z.literal("")),
  shelfLife: optionalNum(0),
  storageConditions: z.string().max(500).optional().or(z.literal("")),
  fssaiApprovalNo: z.string().max(50).optional().or(z.literal("")),
  formulationId: z.string().uuid("Invalid formulation ID").optional().or(z.literal("")),
  customerId: z.string().uuid("Invalid customer ID").optional().or(z.literal("")),
  msdsUrl: z.string().url("Enter a valid URL").optional().or(z.literal("")),
  coaRequired: z.boolean().default(true),
  minStockLevel: optionalNum(0),
  maxStockLevel: optionalNum(0),
});

export type ProductFormValues = z.infer<typeof productSchema>;
