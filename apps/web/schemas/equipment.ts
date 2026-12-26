import { z } from "zod";

export const EQUIPMENT_TYPES = [
  "TABLET_PRESS", "CAPSULE_FILLING", "COATING_MACHINE", "GRANULATOR",
  "BLENDER", "SOFTGEL_MACHINE", "LIQUID_FILLING", "STRIP_PACKING",
  "BLISTER_PACKING", "ANALYTICAL_BALANCE", "PH_METER", "HPLC", "OTHER",
] as const;

export const EQUIPMENT_STATUSES = [
  "OPERATIONAL", "UNDER_MAINTENANCE", "OUT_OF_SERVICE", "DECOMMISSIONED",
] as const;

export const QUALIFICATION_STATUSES = [
  "NOT_QUALIFIED", "IQ_DONE", "OQ_DONE", "PQ_DONE", "FULLY_QUALIFIED",
] as const;

export const equipmentSchema = z.object({
  name: z.string().min(1, "Equipment name is required").max(200),
  code: z.string().max(50).optional().or(z.literal("")),
  type: z.enum(EQUIPMENT_TYPES, { errorMap: () => ({ message: "Select equipment type" }) }),
  capacity: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().min(0).optional().nullable(),
  ),
  unit: z.string().max(50).optional().or(z.literal("")),
  location: z.string().max(200).optional().or(z.literal("")),
  status: z.enum(EQUIPMENT_STATUSES).default("OPERATIONAL"),
  qualificationStatus: z.enum(QUALIFICATION_STATUSES).default("NOT_QUALIFIED"),
  lastCalibratedAt: z.string().optional().or(z.literal("")),
  nextCalibrationDue: z.string().optional().or(z.literal("")),
  lastMaintenanceAt: z.string().optional().or(z.literal("")),
  nextMaintenanceDue: z.string().optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

export type EquipmentFormValues = z.infer<typeof equipmentSchema>;
