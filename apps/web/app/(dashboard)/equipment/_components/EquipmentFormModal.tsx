"use client";

import { useEffect } from "react";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { FormSection } from "@/components/shared/FormSection";
import { applyApiErrors } from "@/lib/form-errors";
import {
  equipmentSchema,
  EQUIPMENT_TYPES,
  EQUIPMENT_STATUSES,
  QUALIFICATION_STATUSES,
  type EquipmentFormValues,
} from "@/schemas/equipment";
import type { Equipment } from "@/types/equipment";

const TYPE_LABELS: Record<string, string> = {
  TABLET_PRESS: "Tablet Press", CAPSULE_FILLING: "Capsule Filling",
  COATING_MACHINE: "Coating Machine", GRANULATOR: "Granulator",
  BLENDER: "Blender", SOFTGEL_MACHINE: "Softgel Machine",
  LIQUID_FILLING: "Liquid Filling", STRIP_PACKING: "Strip Packing",
  BLISTER_PACKING: "Blister Packing", ANALYTICAL_BALANCE: "Analytical Balance",
  PH_METER: "pH Meter", HPLC: "HPLC", OTHER: "Other",
};

const STATUS_LABELS: Record<string, string> = {
  OPERATIONAL: "Operational", UNDER_MAINTENANCE: "Under Maintenance",
  OUT_OF_SERVICE: "Out of Service", DECOMMISSIONED: "Decommissioned",
};

const QUAL_LABELS: Record<string, string> = {
  NOT_QUALIFIED: "Not Qualified", IQ_DONE: "IQ Done",
  OQ_DONE: "OQ Done", PQ_DONE: "PQ Done", FULLY_QUALIFIED: "Fully Qualified",
};

function Field({ label, required, tooltip, error, children, htmlFor }: {
  label: string; required?: boolean; tooltip?: string; error?: string;
  children: React.ReactNode; htmlFor?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <Label htmlFor={htmlFor} className="text-small font-medium">
          {label}
          {required && <span className="ml-0.5 text-[var(--color-danger)]" aria-hidden="true">*</span>}
        </Label>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      {children}
      {error && <p className="text-caption text-[var(--color-danger)]" role="alert">{error}</p>}
    </div>
  );
}

interface EquipmentFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  equipment?: Equipment;
  onSubmit: (data: EquipmentFormValues) => Promise<void>;
  isSubmitting: boolean;
}

export function EquipmentFormModal({
  open, onOpenChange, mode, equipment, onSubmit, isSubmitting,
}: EquipmentFormModalProps) {
  const {
    register, handleSubmit, control, reset, setError, formState: { errors },
  } = useForm<EquipmentFormValues>({
    resolver: zodResolver(equipmentSchema) as Resolver<EquipmentFormValues>,
    defaultValues: {
      name: "", code: "", type: undefined, capacity: undefined,
      unit: "", location: "", status: "OPERATIONAL",
      qualificationStatus: "NOT_QUALIFIED",
      lastCalibratedAt: "", nextCalibrationDue: "",
      lastMaintenanceAt: "", nextMaintenanceDue: "", notes: "",
    },
  });

  // Reset form when modal opens with existing data
  useEffect(() => {
    if (open) {
      reset({
        name: equipment?.name ?? "",
        code: equipment?.code ?? "",
        type: equipment?.type ?? undefined,
        capacity: equipment?.capacity ?? undefined,
        unit: equipment?.unit ?? "",
        location: equipment?.location ?? "",
        status: equipment?.status ?? "OPERATIONAL",
        qualificationStatus: equipment?.qualificationStatus ?? "NOT_QUALIFIED",
        lastCalibratedAt: equipment?.lastCalibratedAt ? equipment.lastCalibratedAt.split("T")[0] : "",
        nextCalibrationDue: equipment?.nextCalibrationDue ? equipment.nextCalibrationDue.split("T")[0] : "",
        lastMaintenanceAt: equipment?.lastMaintenanceAt ? equipment.lastMaintenanceAt.split("T")[0] : "",
        nextMaintenanceDue: equipment?.nextMaintenanceDue ? equipment.nextMaintenanceDue.split("T")[0] : "",
        notes: equipment?.notes ?? "",
      });
    }
  }, [open, equipment, reset]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-h2">
            {mode === "create" ? "Add Equipment" : "Edit Equipment"}
          </DialogTitle>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(async (data) => {
            try {
              await onSubmit(data);
            } catch (err) {
              applyApiErrors(err, setError);
            }
          })}
          noValidate
          className="space-y-5"
        >
          {/* Core fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Equipment name" required htmlFor="eq-name" error={errors.name?.message}>
                <Input id="eq-name" autoFocus placeholder="Rotary Tablet Press #1" {...register("name")} aria-invalid={!!errors.name} />
              </Field>
            </div>

            <Field label="Code" htmlFor="eq-code" error={errors.code?.message} tooltip={mode === "create" ? "Leave blank for auto-generation" : "Unique equipment code"}>
              <Input id="eq-code" placeholder={mode === "create" ? "Auto-generated" : ""} {...register("code")} className="font-mono" />
            </Field>

            <Field label="Type" required error={errors.type?.message}>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Select value={field.value ?? ""} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Equipment type" aria-invalid={!!errors.type}>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {EQUIPMENT_TYPES.map((t) => (
                        <SelectItem key={t} value={t} className="text-small">{TYPE_LABELS[t] ?? t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="Capacity" htmlFor="eq-capacity" error={errors.capacity?.message as string}>
              <Controller
                name="capacity"
                control={control}
                render={({ field }) => (
                  <Input id="eq-capacity" type="number" inputMode="numeric" placeholder="100000" min={0}
                    value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? null : Number(e.target.value))} />
                )}
              />
            </Field>

            <Field label="Capacity unit" htmlFor="eq-unit" error={errors.unit?.message}>
              <Input id="eq-unit" placeholder="tablets/hr" {...register("unit")} />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Location" htmlFor="eq-location" error={errors.location?.message}>
                <Input id="eq-location" placeholder="Production Floor A" {...register("location")} />
              </Field>
            </div>

            <Field label="Operational status" error={errors.status?.message}>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EQUIPMENT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="text-small">{STATUS_LABELS[s]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="Qualification" error={errors.qualificationStatus?.message}>
              <Controller
                name="qualificationStatus"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Qualification status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {QUALIFICATION_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="text-small">{QUAL_LABELS[s]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>

          {/* Calibration & Maintenance dates */}
          <FormSection title="Calibration & Maintenance" collapsible defaultOpen={!!(equipment?.lastCalibratedAt || equipment?.nextCalibrationDue)}>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Last calibrated" htmlFor="eq-lastCal" error={errors.lastCalibratedAt?.message}>
                <Input id="eq-lastCal" type="date" {...register("lastCalibratedAt")} />
              </Field>
              <Field label="Next calibration due" htmlFor="eq-nextCal" error={errors.nextCalibrationDue?.message}>
                <Input id="eq-nextCal" type="date" {...register("nextCalibrationDue")} />
              </Field>
              <Field label="Last maintenance" htmlFor="eq-lastMaint" error={errors.lastMaintenanceAt?.message}>
                <Input id="eq-lastMaint" type="date" {...register("lastMaintenanceAt")} />
              </Field>
              <Field label="Next maintenance due" htmlFor="eq-nextMaint" error={errors.nextMaintenanceDue?.message}>
                <Input id="eq-nextMaint" type="date" {...register("nextMaintenanceDue")} />
              </Field>
            </div>
          </FormSection>

          <Field label="Notes" htmlFor="eq-notes" error={errors.notes?.message}>
            <Textarea id="eq-notes" rows={2} placeholder="Serviced annually by OEM" {...register("notes")} className="resize-none text-small" />
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
              {mode === "create" ? "Create Equipment" : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
