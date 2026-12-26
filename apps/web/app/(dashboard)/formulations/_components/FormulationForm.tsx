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
import { formulationSchema, FORMULATION_CATEGORIES, type FormulationFormValues } from "@/schemas/formulation";
import { applyApiErrors } from "@/lib/form-errors";
import type { Formulation } from "@/types/formulation";
import { IngredientsArray } from "./IngredientsArray";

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

interface FormulationFormProps {
  defaultValues?: Partial<Formulation>;
  onSubmit: (data: FormulationFormValues) => Promise<void>;
  isSubmitting: boolean;
  mode: "create" | "edit";
}

export function FormulationForm({ defaultValues, onSubmit, isSubmitting, mode }: FormulationFormProps) {
  const router = useRouter();

  const { register, handleSubmit, control, setValue, setError, formState: { errors, isDirty } } = useForm<FormulationFormValues>({
    resolver: zodResolver(formulationSchema) as Resolver<FormulationFormValues>,
    defaultValues: {
      name: defaultValues?.name ?? "",
      code: defaultValues?.code ?? "",
      category: defaultValues?.category ?? "",
      description: defaultValues?.description ?? "",
      totalWeight: defaultValues?.totalWeight ?? undefined,
      yieldPercentage: defaultValues?.yieldPercentage ?? 95,
      minBatchSize: defaultValues?.minBatchSize ?? undefined,
      maxBatchSize: defaultValues?.maxBatchSize ?? undefined,
      instructions: defaultValues?.instructions ?? "",
      qualityCriteria: defaultValues?.qualityCriteria ?? "",
      ingredients: defaultValues?.ingredients?.length
        ? defaultValues.ingredients.map((i) => ({
            rawMaterialId: i.rawMaterialId,
            quantity: i.quantity,
            unit: i.unit,
            percentage: i.percentage ?? undefined,
            notes: i.notes ?? "",
          }))
        : [{ rawMaterialId: "", quantity: 0, unit: "kg", percentage: undefined, notes: "" }],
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
        <FormSection title="Formulation Details">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Name" required htmlFor="name" error={errors.name?.message}>
              <Input
                id="name"
                placeholder="Joint Care Tablet 500mg"
                autoFocus={mode === "create"}
                {...register("name")}
                aria-invalid={!!errors.name}
              />
            </Field>

            <Field
              label="Code"
              htmlFor="code"
              error={errors.code?.message}
              tooltip="Leave blank to auto-generate (FM-XXXX format)"
            >
              <Input
                id="code"
                placeholder="FM-0001 (auto)"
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
                      {FORMULATION_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c} className="text-small">{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <div className="lg:col-span-3">
              <Field label="Description" htmlFor="description" error={errors.description?.message}>
                <Textarea
                  id="description"
                  rows={2}
                  placeholder="Brief description of the formulation…"
                  {...register("description")}
                  className="resize-none text-small"
                />
              </Field>
            </div>
          </div>
        </FormSection>

        {/* Batch Parameters */}
        <FormSection title="Batch Parameters" collapsible defaultOpen>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Field
              label="Total weight (g)"
              htmlFor="totalWeight"
              error={errors.totalWeight?.message as string}
              tooltip="Total weight of the formulation per unit"
            >
              <Controller
                name="totalWeight"
                control={control}
                render={({ field }) => (
                  <Input
                    id="totalWeight"
                    type="number" inputMode="decimal" step="0.1" min={0} placeholder="500"
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    className="font-mono"
                  />
                )}
              />
            </Field>

            <Field
              label="Yield %"
              htmlFor="yieldPercentage"
              error={errors.yieldPercentage?.message as string}
              tooltip="Expected yield percentage (default 95%)"
            >
              <Controller
                name="yieldPercentage"
                control={control}
                render={({ field }) => (
                  <Input
                    id="yieldPercentage"
                    type="number" inputMode="decimal" step="0.1" min={0} max={100} placeholder="95"
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    className="font-mono"
                  />
                )}
              />
            </Field>

            <Field
              label="Min batch size"
              htmlFor="minBatchSize"
              error={errors.minBatchSize?.message as string}
            >
              <Controller
                name="minBatchSize"
                control={control}
                render={({ field }) => (
                  <Input
                    id="minBatchSize"
                    type="number" inputMode="numeric" min={0} placeholder="1000"
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    className="font-mono"
                  />
                )}
              />
            </Field>

            <Field
              label="Max batch size"
              htmlFor="maxBatchSize"
              error={errors.maxBatchSize?.message as string}
            >
              <Controller
                name="maxBatchSize"
                control={control}
                render={({ field }) => (
                  <Input
                    id="maxBatchSize"
                    type="number" inputMode="numeric" min={0} placeholder="100000"
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    className="font-mono"
                  />
                )}
              />
            </Field>
          </div>
        </FormSection>

        {/* Ingredients */}
        <FormSection title="Ingredients">
          <div className="mb-3">
            <p className="text-caption text-[var(--color-foreground-subtle)]">
              Search raw materials to add ingredients. Percentages are optional but useful for QC.
            </p>
          </div>
          <IngredientsArray
            control={control}
            register={register as never}
            errors={errors}
            setValue={setValue}
          />
        </FormSection>

        {/* Technical Details */}
        <FormSection title="Manufacturing Instructions" collapsible defaultOpen={!!(defaultValues?.instructions || defaultValues?.qualityCriteria)}>
          <div className="space-y-4">
            <Field label="Manufacturing instructions" htmlFor="instructions" error={errors.instructions?.message}>
              <Textarea
                id="instructions"
                rows={4}
                placeholder="Step-by-step manufacturing process…"
                {...register("instructions")}
                className="resize-none text-small"
              />
            </Field>
            <Field label="Quality criteria" htmlFor="qualityCriteria" error={errors.qualityCriteria?.message}>
              <Textarea
                id="qualityCriteria"
                rows={3}
                placeholder="Assay ≥ 98%, Dissolution ≥ 75% in 30 min…"
                {...register("qualityCriteria")}
                className="resize-none text-small"
              />
            </Field>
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
          {mode === "create" ? "Create Formulation" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
