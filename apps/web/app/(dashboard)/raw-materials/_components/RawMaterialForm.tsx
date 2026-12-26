"use client";

import { useRouter } from "next/navigation";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { useDirtyFormGuard } from "@/hooks/useDirtyFormGuard";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useSuppliers } from "@/lib/queries/suppliers";
import { rawMaterialSchema, type RawMaterialFormValues } from "@/schemas/raw-material";
import { INQUIRY_UNITS } from "@/schemas/inquiry";
import type { RawMaterial } from "@/types/raw-material";
import { applyApiErrors } from "@/lib/form-errors";

const GST_RATES = [0, 5, 12, 18, 28];

const RM_CATEGORIES = [
  "API", "Excipient", "Filler", "Binder", "Disintegrant", "Lubricant",
  "Coating Material", "Capsule Shell", "Packaging Material", "Solvent",
  "Preservative", "Flavour", "Colour", "Other",
];

function Field({
  label, required, tooltip, error, children, htmlFor,
}: {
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

interface RawMaterialFormProps {
  defaultValues?: Partial<RawMaterial>;
  onSubmit: (data: RawMaterialFormValues) => Promise<void>;
  isSubmitting: boolean;
  mode: "create" | "edit";
  nextCode?: string;
}

export function RawMaterialForm({ defaultValues, onSubmit, isSubmitting, mode, nextCode }: RawMaterialFormProps) {
  const router = useRouter();
  const { data: suppliersData } = useSuppliers({ limit: 100, isActive: "true" });
  const suppliers = suppliersData?.data ?? [];

  const { register, handleSubmit, control, setError, formState: { errors, isDirty } } = useForm<RawMaterialFormValues>({
    resolver: zodResolver(rawMaterialSchema) as Resolver<RawMaterialFormValues>,
    defaultValues: {
      name: defaultValues?.name ?? "",
      code: defaultValues?.code ?? "",
      category: defaultValues?.category ?? "",
      unit: defaultValues?.unit ?? "kg",
      hsnCode: defaultValues?.hsnCode ?? "",
      defaultGstRate: defaultValues?.defaultGstRate ?? 18,
      supplierId: defaultValues?.supplierId ?? "",
      unitPrice: defaultValues?.unitPrice ?? undefined,
      currentStock: defaultValues?.currentStock ?? 0,
      minStockLevel: defaultValues?.minStockLevel ?? undefined,
      maxStockLevel: defaultValues?.maxStockLevel ?? undefined,
      description: defaultValues?.description ?? "",
      specifications: defaultValues?.specifications ?? "",
      storageConditions: defaultValues?.storageConditions ?? "",
      shelfLife: defaultValues?.shelfLife ?? undefined,
    },
  });

  useDirtyFormGuard(isDirty);

  return (
    <form
      onSubmit={handleSubmit(async (data) => {
        try {
          await onSubmit(data);
        } catch (err) {
          applyApiErrors(err, setError);
        }
      })}
      noValidate
    >
      <div className="space-y-5 pb-24">

        {/* Basic Info */}
        <FormSection title="Material Information">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Name" required htmlFor="name" error={errors.name?.message}>
              <Input
                id="name"
                placeholder="Glucosamine HCl IP"
                autoFocus={mode === "create"}
                {...register("name")}
                aria-invalid={!!errors.name}
              />
            </Field>

            <Field
              label="Material code"
              htmlFor="code"
              error={errors.code?.message}
              tooltip="Leave blank to auto-generate"
            >
              <Input
                id="code"
                placeholder={nextCode ?? "RM-26-0001 (auto)"}
                {...register("code")}
                className="font-mono text-small"
              />
            </Field>

            <Field label="Category" error={errors.category?.message}>
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || ""} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="Select category…" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="text-small text-[var(--color-foreground-subtle)]">
                        — Uncategorised —
                      </SelectItem>
                      {RM_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c} className="text-small">{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="Unit" required htmlFor="unit" error={errors.unit?.message}>
              <Controller
                name="unit"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-invalid={!!errors.unit}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {INQUIRY_UNITS.map((u) => (
                        <SelectItem key={u} value={u} className="text-small">{u}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field
              label="Preferred supplier"
              error={errors.supplierId?.message}
              tooltip="Optional — links this material to a supplier"
            >
              <Controller
                name="supplierId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || ""} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="Select supplier…" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="text-small text-[var(--color-foreground-subtle)]">
                        — None —
                      </SelectItem>
                      {suppliers.map((s) => (
                        <SelectItem key={s.id} value={s.id} className="text-small">{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field
              label="Unit price (Rs.)"
              htmlFor="unitPrice"
              error={errors.unitPrice?.message as string}
              tooltip="Standard purchase price per unit"
            >
              <Controller
                name="unitPrice"
                control={control}
                render={({ field }) => (
                  <Input
                    id="unitPrice"
                    type="number" inputMode="decimal" step="0.01" placeholder="0.00" min={0}
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    className="font-mono"
                  />
                )}
              />
            </Field>

            <Field
              label="HSN code"
              htmlFor="hsnCode"
              error={errors.hsnCode?.message}
              tooltip="Harmonised System of Nomenclature — auto-fills PO line items"
            >
              <Input
                id="hsnCode"
                placeholder="29054500"
                {...register("hsnCode")}
                className="font-mono text-small"
              />
            </Field>

            <Field
              label="Default GST rate (%)"
              error={errors.defaultGstRate?.message as string}
              tooltip="Pre-fills GST rate when this material is added to a PO"
            >
              <Controller
                name="defaultGstRate"
                control={control}
                render={({ field }) => (
                  <Select value={String(field.value ?? 18)} onValueChange={(v) => field.onChange(Number(v))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {GST_RATES.map((r) => (
                        <SelectItem key={r} value={String(r)} className="text-small">{r}%</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>
        </FormSection>

        {/* Stock Levels */}
        <FormSection title="Stock Management">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field
              label="Current stock"
              htmlFor="currentStock"
              error={errors.currentStock?.message as string}
              tooltip="Opening stock quantity"
            >
              <Controller
                name="currentStock"
                control={control}
                render={({ field }) => (
                  <Input
                    id="currentStock"
                    type="number" inputMode="decimal" step="any" min={0} placeholder="0"
                    value={field.value ?? 0}
                    onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                    className="font-mono"
                  />
                )}
              />
            </Field>

            <Field
              label="Minimum stock level"
              htmlFor="minStockLevel"
              error={errors.minStockLevel?.message as string}
              tooltip="Triggers a low-stock alert when current stock falls below this"
            >
              <Controller
                name="minStockLevel"
                control={control}
                render={({ field }) => (
                  <Input
                    id="minStockLevel"
                    type="number" inputMode="decimal" step="any" min={0} placeholder="e.g. 50"
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    className="font-mono"
                  />
                )}
              />
            </Field>

            <Field
              label="Maximum stock level"
              htmlFor="maxStockLevel"
              error={errors.maxStockLevel?.message as string}
              tooltip="Used for the stock progress bar visualisation"
            >
              <Controller
                name="maxStockLevel"
                control={control}
                render={({ field }) => (
                  <Input
                    id="maxStockLevel"
                    type="number" inputMode="decimal" step="any" min={0} placeholder="e.g. 500"
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    className="font-mono"
                  />
                )}
              />
            </Field>
          </div>
        </FormSection>

        {/* Technical Details */}
        <FormSection title="Technical Details" collapsible defaultOpen={!!(defaultValues?.specifications || defaultValues?.storageConditions)}>
          <div className="space-y-4">
            <Field label="Description" htmlFor="description" error={errors.description?.message}>
              <Textarea
                id="description"
                rows={2}
                placeholder="Brief description of the material…"
                {...register("description")}
                className="resize-none text-small"
              />
            </Field>

            <Field
              label="Specifications"
              htmlFor="specifications"
              error={errors.specifications?.message}
              tooltip="Quality specs, purity requirements, test parameters"
            >
              <Textarea
                id="specifications"
                rows={3}
                placeholder="Purity ≥ 99%, Heavy metals ≤ 10 ppm, etc."
                {...register("specifications")}
                className="resize-none text-small"
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field
                label="Storage conditions"
                htmlFor="storageConditions"
                error={errors.storageConditions?.message}
              >
                <Input
                  id="storageConditions"
                  placeholder="Store below 25°C, away from moisture"
                  {...register("storageConditions")}
                  className="text-small"
                />
              </Field>

              <Field
                label="Shelf life (months)"
                htmlFor="shelfLife"
                error={errors.shelfLife?.message as string}
                tooltip="How long the material can be stored before it expires"
              >
                <Controller
                  name="shelfLife"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="shelfLife"
                      type="number" inputMode="numeric" min={1} placeholder="24"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                      className="font-mono"
                    />
                  )}
                />
              </Field>
            </div>
          </div>
        </FormSection>
      </div>

      {/* Sticky submit bar */}
      <div
        className="fixed bottom-0 right-0 z-10 flex items-center justify-end gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
        style={{ left: "var(--sidebar-width, 240px)" }}
      >
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
          {mode === "create" ? "Add Material" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
