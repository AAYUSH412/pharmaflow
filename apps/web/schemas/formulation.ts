import { z } from "zod";

export const FORMULATION_STATUSES = ["DRAFT", "APPROVED", "RETIRED"] as const;

export const FORMULATION_CATEGORIES = [
  "Tablet", "Capsule", "Softgel", "Syrup", "Drops", "Powder",
  "Effervescent", "Gummy", "Protein Supplement", "Other",
];

const ingredientSchema = z.object({
  rawMaterialId: z.string().uuid("Select a valid raw material"),
  quantity: z.preprocess(
    (v) => (v === "" || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Must be > 0"),
  ),
  unit: z.string().min(1, "Unit is required").max(30),
  percentage: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().min(0).max(100).optional(),
  ),
  notes: z.string().max(300).optional().or(z.literal("")),
});

export const formulationSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  code: z.string().max(50).optional().or(z.literal("")),
  category: z.string().max(100).optional().or(z.literal("")),
  description: z.string().max(2000).optional().or(z.literal("")),
  totalWeight: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().positive().optional(),
  ),
  yieldPercentage: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().min(0).max(100).optional(),
  ),
  minBatchSize: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().positive().optional(),
  ),
  maxBatchSize: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().positive().optional(),
  ),
  instructions: z.string().max(5000).optional().or(z.literal("")),
  qualityCriteria: z.string().max(2000).optional().or(z.literal("")),
  ingredients: z.array(ingredientSchema).min(1, "Add at least one ingredient"),
});

export type FormulationFormValues = z.infer<typeof formulationSchema>;
export type IngredientFormValues = z.infer<typeof ingredientSchema>;
