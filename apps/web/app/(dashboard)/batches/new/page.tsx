"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertTriangle, Check, ChevronsUpDown, FlaskConical, Loader2, Plus, Settings2 } from "lucide-react";
import { DependencyGate } from "@/components/shared/DependencyGate";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useFormulations } from "@/lib/queries/formulations";
import { useEquipmentList, useCreateEquipment } from "@/lib/queries/equipment";
import { useCreateBatch, useNextBatchNumber } from "@/lib/queries/batches";
import { cn } from "@/lib/utils";
import type { Equipment, EquipmentType } from "@/types/equipment";

const EQUIPMENT_TYPES: EquipmentType[] = [
  "TABLET_PRESS", "CAPSULE_FILLING", "COATING_MACHINE", "GRANULATOR",
  "BLENDER", "SOFTGEL_MACHINE", "LIQUID_FILLING", "STRIP_PACKING",
  "BLISTER_PACKING", "ANALYTICAL_BALANCE", "PH_METER", "HPLC", "OTHER",
];

const equipQuickSchema = z.object({
  name: z.string().min(1, "Equipment name is required").max(200),
  type: z.enum(["TABLET_PRESS", "CAPSULE_FILLING", "COATING_MACHINE", "GRANULATOR",
    "BLENDER", "SOFTGEL_MACHINE", "LIQUID_FILLING", "STRIP_PACKING",
    "BLISTER_PACKING", "ANALYTICAL_BALANCE", "PH_METER", "HPLC", "OTHER"] as const),
});
type EquipQuickValues = z.infer<typeof equipQuickSchema>;

function EquipmentQuickCreateModal({
  open, initialName, onClose, onCreated,
}: {
  open: boolean; initialName: string;
  onClose: () => void; onCreated: (eq: Equipment) => void;
}) {
  const mutation = useCreateEquipment();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EquipQuickValues>({
    resolver: zodResolver(equipQuickSchema) as Resolver<EquipQuickValues>,
    defaultValues: { name: initialName, type: "OTHER" },
  });
  async function onSubmit(data: EquipQuickValues) {
    const eq = await mutation.mutateAsync({ name: data.name, type: data.type });
    reset();
    onCreated(eq as Equipment);
  }
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent style={{ width: "min(420px, 95vw)", maxWidth: "min(420px, 95vw)" }}>
        <DialogHeader>
          <DialogTitle>Quick-add Equipment</DialogTitle>
          <p className="text-small text-[var(--color-foreground-subtle)]">Add essentials now — fill details later from Equipment.</p>
        </DialogHeader>
        <form id="qc-equip-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qe-name" className="text-small font-medium">Name <span className="text-[var(--color-danger)]">*</span></Label>
            <Input id="qe-name" {...register("name")} autoFocus className="text-small" />
            {errors.name && <p className="text-caption text-[var(--color-danger)]">{errors.name.message}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-small font-medium">Type <span className="text-[var(--color-danger)]">*</span></Label>
            <select {...register("type")} className="h-9 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-small focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)]">
              {EQUIPMENT_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
            </select>
          </div>
        </form>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { reset(); onClose(); }} disabled={isSubmitting || mutation.isPending}>Cancel</Button>
          <Button type="submit" form="qc-equip-form" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" />}
            Create & Select
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const batchSchema = z.object({
  formulationId: z.string().uuid("Select a valid formulation"),
  plannedQty: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number({ invalid_type_error: "Enter a valid quantity" }).positive("Must be > 0"),
  ),
  equipmentId: z.string().uuid().optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

type BatchFormValues = z.infer<typeof batchSchema>;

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

export default function NewBatchPage() {
  const router = useRouter();
  const createMutation = useCreateBatch();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const { data: nextNumber } = useNextBatchNumber();
  const [equipOpen, setEquipOpen] = useState(false);
  const [equipSearch, setEquipSearch] = useState("");
  const [equipQuickCreate, setEquipQuickCreate] = useState(false);
  const [selectedEquipLabel, setSelectedEquipLabel] = useState("");

  // Load formulations (active, limit 100)
  const { data: formulationsData } = useFormulations({ limit: 100 });
  const formulations = (formulationsData?.data ?? []).filter((f) => f.isActive);

  // Load equipment with search
  const { data: equipmentData } = useEquipmentList({ search: equipSearch || undefined, limit: 30, isActive: "true" });
  const equipment = equipmentData?.data ?? [];

  const {
    register, handleSubmit, control, watch, formState: { errors, isSubmitting },
  } = useForm<BatchFormValues>({
    resolver: zodResolver(batchSchema) as Resolver<BatchFormValues>,
    defaultValues: {
      formulationId: "",
      plannedQty: undefined,
      equipmentId: "",
      notes: "",
    },
  });

  const watchedFormulationId = watch("formulationId");
  const selectedFormulation = formulations.find((f) => f.id === watchedFormulationId);

  async function onSubmit(data: BatchFormValues) {
    const batch = await createMutation.mutateAsync({
      formulationId: data.formulationId,
      plannedQty: data.plannedQty,
      equipmentId: data.equipmentId || undefined,
      notes: data.notes || undefined,
    });
    setIsRedirecting(true);
    router.push(`/batches/${batch.id}`);
  }

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="New Batch"
        description={nextNumber ? `Next number: ${nextNumber}` : "Create a new production batch."}
        breadcrumb={[
          { label: "Batches", href: "/batches" },
          { label: "New Batch" },
        ]}
      />

      <DependencyGate
        isEmpty={formulations.length === 0}
        icon={FlaskConical}
        title="No formulations yet"
        description="You need at least one active formulation before creating a batch."
        createHref="/formulations/new"
        createLabel="Add First Formulation"
      >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="max-w-2xl space-y-5">

          <FormSection title="Batch Details">
            <div className="space-y-4">
              <Field label="Formulation" required error={errors.formulationId?.message}>
                <Controller
                  name="formulationId"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger
                        aria-label="Formulation"
                        aria-invalid={!!errors.formulationId}
                        autoFocus
                      >
                        <SelectValue placeholder="Select formulation…" />
                      </SelectTrigger>
                      <SelectContent>
                        {formulations.map((f) => (
                          <SelectItem key={f.id} value={f.id} className="text-small">
                            <span className="font-medium">{f.name}</span>
                            <span className="ml-2 font-mono text-[var(--color-foreground-subtle)]">
                              {f.code}
                            </span>
                            {f.status !== "APPROVED" && (
                              <span className="ml-2 text-[var(--color-warning-foreground)]">
                                ({f.status})
                              </span>
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              {/* Formulation info card */}
              {selectedFormulation && (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3 space-y-1.5">
                  <div className="flex items-center justify-between text-small">
                    <span className="text-[var(--color-foreground-muted)]">Category</span>
                    <span>{selectedFormulation.category ?? "—"}</span>
                  </div>
                  <div className="flex items-center justify-between text-small">
                    <span className="text-[var(--color-foreground-muted)]">Total weight</span>
                    <span className="font-mono">
                      {selectedFormulation.totalWeight != null
                        ? `${selectedFormulation.totalWeight} g/unit`
                        : "Not set"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-small">
                    <span className="text-[var(--color-foreground-muted)]">Status</span>
                    <span className={selectedFormulation.status !== "APPROVED" ? "text-[var(--color-warning-foreground)]" : ""}>
                      {selectedFormulation.status}
                    </span>
                  </div>
                  {selectedFormulation.minBatchSize && (
                    <div className="flex items-center justify-between text-small">
                      <span className="text-[var(--color-foreground-muted)]">Min / Max batch</span>
                      <span className="font-mono">
                        {selectedFormulation.minBatchSize}
                        {selectedFormulation.maxBatchSize ? ` – ${selectedFormulation.maxBatchSize}` : "+"}
                      </span>
                    </div>
                  )}
                  {!selectedFormulation.totalWeight && (
                    <div className="flex items-center gap-1.5 text-caption text-[var(--color-danger-foreground)] mt-1">
                      <AlertTriangle size={11} aria-hidden="true" />
                      Formulation has no totalWeight — batch creation will fail. Edit the formulation first.
                    </div>
                  )}
                </div>
              )}

              <Field
                label="Planned quantity (units)"
                required
                htmlFor="plannedQty"
                error={errors.plannedQty?.message as string}
                tooltip="Number of units to produce in this batch"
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
                label="Equipment"
                error={errors.equipmentId?.message}
                tooltip="Optional — link this batch to a specific piece of equipment"
              >
                <Controller
                  name="equipmentId"
                  control={control}
                  render={({ field }) => (
                    <>
                      <Popover open={equipOpen} onOpenChange={setEquipOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            role="combobox"
                            aria-expanded={equipOpen}
                            className="w-full justify-between font-normal text-small h-9 px-3"
                          >
                            {field.value ? (
                              <span className="flex items-center gap-1.5 truncate">
                                <Settings2 size={12} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                                <span className="truncate">{equipment.find((e) => e.id === field.value)?.name ?? selectedEquipLabel}</span>
                              </span>
                            ) : (
                              <span className="text-[var(--color-foreground-subtle)]">No equipment (optional)</span>
                            )}
                            <ChevronsUpDown size={12} className="shrink-0 text-[var(--color-foreground-subtle)]" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[320px] p-0" align="start">
                          <Command shouldFilter={false}>
                            <CommandInput placeholder="Search equipment…" value={equipSearch} onValueChange={setEquipSearch} />
                            <CommandList>
                              <CommandEmpty className="py-4 text-center text-small text-[var(--color-foreground-subtle)]">
                                {equipSearch ? `No equipment found for "${equipSearch}".` : "Type to search."}
                              </CommandEmpty>
                              {(field.value || equipment.length > 0) && (
                                <CommandGroup>
                                  {field.value && (
                                    <CommandItem value="__clear__" onSelect={() => { field.onChange(""); setSelectedEquipLabel(""); setEquipOpen(false); }} className="text-[var(--color-foreground-subtle)] text-small">
                                      — Clear selection —
                                    </CommandItem>
                                  )}
                                  {equipment.map((eq) => (
                                    <CommandItem key={eq.id} value={eq.id} onSelect={() => { field.onChange(eq.id); setSelectedEquipLabel(eq.name); setEquipOpen(false); setEquipSearch(""); }} className="gap-2">
                                      <Check size={12} className={cn(field.value === eq.id ? "opacity-100" : "opacity-0")} />
                                      <div className="flex-1 min-w-0">
                                        <p className="text-small font-medium truncate">{eq.name}</p>
                                        <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">{eq.code} · {eq.type.replace(/_/g, " ")}</p>
                                      </div>
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              )}
                              <CommandGroup>
                                <CommandItem value="__create__" onSelect={() => { setEquipOpen(false); setEquipQuickCreate(true); }} className="gap-2 text-[var(--color-primary)] data-[selected]:text-[var(--color-primary)]">
                                  <Plus size={12} />
                                  <span className="text-small">{equipSearch ? `Create "${equipSearch}"` : "Create new equipment"}</span>
                                </CommandItem>
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <EquipmentQuickCreateModal
                        open={equipQuickCreate}
                        initialName={equipSearch}
                        onClose={() => setEquipQuickCreate(false)}
                        onCreated={(eq) => { setEquipQuickCreate(false); field.onChange(eq.id); setSelectedEquipLabel(eq.name); setEquipSearch(""); }}
                      />
                    </>
                  )}
                />
              </Field>

              <Field label="Notes" htmlFor="notes" error={errors.notes?.message}>
                <Textarea
                  id="notes"
                  rows={3}
                  placeholder="Batch-specific notes, special instructions…"
                  {...register("notes")}
                  className="resize-none text-small"
                />
              </Field>
            </div>
          </FormSection>

          {/* Warning about stock check */}
          <div className="flex items-start gap-3 rounded-xl border border-[var(--color-info-tint)] bg-[var(--color-info-tint)] px-4 py-3">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-info-foreground)]" aria-hidden="true" />
            <p className="text-small text-[var(--color-info-foreground)]">
              <span className="font-semibold">Stock check on create.</span>{" "}
              The backend verifies that sufficient raw material stock is available before creating the batch.
              If any ingredient is short, creation will fail. Use the formulation's Stock Check tab first.
            </p>
          </div>
        </div>

        {/* Sticky submit bar */}
        <div
          className="fixed bottom-0 right-0 z-10 flex items-center justify-end gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
          style={{ left: "var(--sidebar-width, 240px)" }}
        >
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting || isRedirecting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || isRedirecting}>
            {(isSubmitting || isRedirecting) && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Create Batch
          </Button>
        </div>
      </form>
      </DependencyGate>
    </div>
  );
}
