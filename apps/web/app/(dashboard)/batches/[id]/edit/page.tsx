"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useBatch, useUpdateBatch } from "@/lib/queries/batches";
import { useEquipmentList } from "@/lib/queries/equipment";

const editSchema = z.object({
  plannedQty: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Must be > 0"),
  ),
  actualQty: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Must be > 0").optional(),
  ),
  startDate: z.string().optional().or(z.literal("")),
  endDate: z.string().optional().or(z.literal("")),
  equipmentId: z.string().uuid().optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
}).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return new Date(data.endDate) >= new Date(data.startDate);
    }
    return true;
  },
  { message: "End date must be on or after start date", path: ["endDate"] },
);

type EditFormValues = z.infer<typeof editSchema>;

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

export default function EditBatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: batch, isLoading, isError, refetch } = useBatch(id);
  const updateMutation = useUpdateBatch(id);
  const { data: equipmentData } = useEquipmentList({ limit: 100, isActive: "true" });
  const equipment = equipmentData?.data ?? [];

  const {
    register, handleSubmit, control, formState: { errors, isSubmitting },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema) as Resolver<EditFormValues>,
    values: batch
      ? {
          plannedQty: batch.plannedQty,
          actualQty: batch.actualQty ?? (undefined),
          startDate: batch.startDate ? batch.startDate.split("T")[0] : "",
          endDate: batch.endDate ? batch.endDate.split("T")[0] : "",
          equipmentId: batch.equipmentId ?? "",
          notes: batch.notes ?? "",
        }
      : undefined,
  });

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !batch) return (
    <ErrorState
      description="Could not load batch."
      retry={refetch}
      action={{ label: "Back", onClick: () => router.push("/batches") }}
    />
  );

  // Block edit on terminal states
  const isLocked = ["COMPLETED", "REJECTED", "CANCELLED"].includes(batch.status);
  if (isLocked) {
    return (
      <ErrorState
        description={`Batch is ${batch.status.toLowerCase()} and cannot be edited.`}
        action={{ label: "Back to batch", onClick: () => router.push(`/batches/${id}`) }}
      />
    );
  }

  async function onSubmit(data: EditFormValues) {
    await updateMutation.mutateAsync({
      plannedQty: data.plannedQty,
      actualQty: data.actualQty,
      startDate: data.startDate ? new Date(data.startDate).toISOString() : undefined,
      endDate: data.endDate ? new Date(data.endDate).toISOString() : undefined,
      equipmentId: data.equipmentId || undefined,
      notes: data.notes || undefined,
    });
    router.push(`/batches/${id}`);
  }

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="Edit Batch"
        description={`${batch.batchNumber} · ${batch.formulation.name}`}
        breadcrumb={[
          { label: "Batches", href: "/batches" },
          { label: batch.batchNumber, href: `/batches/${id}` },
          { label: "Edit" },
        ]}
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="max-w-2xl space-y-5">
          <FormSection title="Quantities">
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Planned quantity (units)"
                required
                htmlFor="plannedQty"
                error={errors.plannedQty?.message as string}
              >
                <Controller
                  name="plannedQty"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="plannedQty"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      placeholder="10000"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                      aria-invalid={!!errors.plannedQty}
                      className="font-mono"
                    />
                  )}
                />
              </Field>

              <Field
                label="Actual quantity (units)"
                htmlFor="actualQty"
                error={errors.actualQty?.message as string}
                tooltip="Fill in after production completes"
              >
                <Controller
                  name="actualQty"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="actualQty"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      placeholder="—"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                      aria-invalid={!!errors.actualQty}
                      className="font-mono"
                    />
                  )}
                />
              </Field>
            </div>
          </FormSection>

          <FormSection title="Dates">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Start date" htmlFor="startDate" error={errors.startDate?.message}>
                <Input
                  id="startDate"
                  type="date"
                  {...register("startDate")}
                  aria-invalid={!!errors.startDate}
                  className="text-small"
                />
              </Field>

              <Field
                label="End date"
                htmlFor="endDate"
                error={errors.endDate?.message}
                tooltip="Actual completion date"
              >
                <Input
                  id="endDate"
                  type="date"
                  {...register("endDate")}
                  aria-invalid={!!errors.endDate}
                  className="text-small"
                />
              </Field>
            </div>
          </FormSection>

          <FormSection title="Equipment & Notes">
            <div className="space-y-4">
              <Field label="Equipment" error={errors.equipmentId?.message}>
                <Controller
                  name="equipmentId"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value || ""} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="No equipment (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none" className="text-small text-[var(--color-foreground-subtle)]">
                          — None —
                        </SelectItem>
                        {equipment.map((eq) => (
                          <SelectItem key={eq.id} value={eq.id} className="text-small">
                            <span className="font-medium">{eq.name}</span>
                            <span className="ml-2 font-mono text-caption text-[var(--color-foreground-subtle)]">
                              {eq.code}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Notes" htmlFor="notes" error={errors.notes?.message}>
                <Textarea
                  id="notes"
                  rows={3}
                  placeholder="Batch-specific notes, observations…"
                  {...register("notes")}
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
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(`/batches/${id}`)}
            disabled={isSubmitting || updateMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || updateMutation.isPending}>
            {(isSubmitting || updateMutation.isPending) && (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            )}
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
