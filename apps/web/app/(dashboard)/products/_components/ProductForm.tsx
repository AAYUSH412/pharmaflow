"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { useDirtyFormGuard } from "@/hooks/useDirtyFormGuard";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { DOSAGE_FORMS } from "@/lib/constants";
import { productSchema, type ProductFormValues } from "@/schemas/product";
import type { Product } from "@/types/product";
import { applyApiErrors } from "@/lib/form-errors";
import { useFormulations } from "@/lib/queries/formulations";
import { useCustomers } from "@/lib/queries/customers";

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

const DOSAGE_LABELS: Record<string, string> = {
  TABLET: "Tablet", CAPSULE: "Capsule", SOFTGEL: "Softgel", SYRUP: "Syrup",
  DROPS: "Drops", POWDER: "Powder", EFFERVESCENT: "Effervescent",
  GUMMY: "Gummy", PROTEIN_SUPPLEMENT: "Protein Supplement", OTHER: "Other",
};

const GST_RATES = [0, 5, 12, 18, 28];

interface ProductFormProps {
  defaultValues?: Partial<Product>;
  onSubmit: (data: ProductFormValues) => Promise<void>;
  isSubmitting: boolean;
  mode: "create" | "edit";
}

export function ProductForm({ defaultValues, onSubmit, isSubmitting, mode }: ProductFormProps) {
  const router = useRouter();
  const [formulationOpen, setFormulationOpen] = useState(false);
  const [formulationSearch, setFormulationSearch] = useState("");
  const [customerOpen, setCustomerOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");

  const { data: formulationsData } = useFormulations({ search: formulationSearch || undefined, limit: 30 });
  const formulations = formulationsData?.data ?? [];
  const { data: customersData } = useCustomers({ search: customerSearch || undefined, limit: 30, isActive: "true" });
  const customers = customersData?.data ?? [];

  const {
    register, handleSubmit, control, watch, setValue, setError, formState: { errors, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as Resolver<ProductFormValues>,
    defaultValues: {
      name: defaultValues?.name ?? "",
      code: defaultValues?.code ?? "",
      brandName: defaultValues?.brandName ?? "",
      therapeuticCategory: defaultValues?.therapeuticCategory ?? "",
      dosageForm: defaultValues?.dosageForm ?? null,
      description: defaultValues?.description ?? "",
      hsnCode: defaultValues?.hsnCode ?? "",
      defaultGstRate: defaultValues?.defaultGstRate ?? 12,
      sellingPrice: defaultValues?.sellingPrice ?? undefined,
      unit: defaultValues?.unit ?? "Strip",
      packSize: defaultValues?.packSize ?? "",
      shelfLife: defaultValues?.shelfLife ?? undefined,
      storageConditions: defaultValues?.storageConditions ?? "",
      fssaiApprovalNo: defaultValues?.fssaiApprovalNo ?? "",
      formulationId: defaultValues?.formulationId ?? "",
      customerId: defaultValues?.customerId ?? "",
      msdsUrl: defaultValues?.msdsUrl ?? "",
      coaRequired: defaultValues?.coaRequired ?? true,
      minStockLevel: defaultValues?.minStockLevel ?? undefined,
      maxStockLevel: defaultValues?.maxStockLevel ?? undefined,
    },
  });

  useDirtyFormGuard(isDirty);

  const watchedFormulationId = watch("formulationId");
  const watchedCustomerId = watch("customerId");

  const selectedFormulation = formulations.find((f) => f.id === watchedFormulationId)
    ?? (watchedFormulationId && defaultValues?.formulation?.id === watchedFormulationId ? defaultValues.formulation : null)
    ?? (watchedFormulationId ? { id: watchedFormulationId, name: "Loading…", code: "" } : null);
  const selectedCustomer = customers.find((c) => c.id === watchedCustomerId)
    ?? (watchedCustomerId && defaultValues?.customer?.id === watchedCustomerId ? defaultValues.customer : null)
    ?? (watchedCustomerId ? { id: watchedCustomerId, name: "Loading…" } : null);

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
        <FormSection title="Basic Information">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Product name" required htmlFor="name" error={errors.name?.message}>
              <Input id="name" autoFocus={mode === "create"} placeholder="Joint Care 500mg Tablet" {...register("name")} aria-invalid={!!errors.name} />
            </Field>

            <Field
              label={mode === "create" ? "Product code (optional)" : "Product code"}
              htmlFor="code"
              error={errors.code?.message}
              tooltip={mode === "create" ? "Leave blank to auto-generate (e.g. PROD-26-0001)" : "Unique product code"}
            >
              <Input id="code" placeholder={mode === "create" ? "Auto-generated" : ""} {...register("code")} className="font-mono" />
            </Field>

            <Field label="Brand name" htmlFor="brandName" error={errors.brandName?.message}>
              <Input id="brandName" placeholder="FlexiCare" {...register("brandName")} />
            </Field>

            <Field label="Therapeutic category" htmlFor="therapeuticCategory" error={errors.therapeuticCategory?.message}>
              <Input id="therapeuticCategory" placeholder="Joint Health" {...register("therapeuticCategory")} />
            </Field>

            <Field label="Dosage form" error={errors.dosageForm?.message}>
              <Controller
                name="dosageForm"
                control={control}
                render={({ field }) => (
                  <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                    <SelectTrigger aria-label="Dosage form">
                      <SelectValue placeholder="Select form" />
                    </SelectTrigger>
                    <SelectContent>
                      {DOSAGE_FORMS.map((f) => (
                        <SelectItem key={f} value={f} className="text-small">{DOSAGE_LABELS[f] ?? f}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <div className="md:col-span-2">
              <Field label="Description" htmlFor="description" error={errors.description?.message}>
                <Textarea id="description" rows={2} placeholder="Brief product description" {...register("description")} className="resize-none text-small" />
              </Field>
            </div>
          </div>
        </FormSection>

        {/* Commercial */}
        <FormSection title="Commercial Details">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Selling price (₹)" htmlFor="sellingPrice" error={errors.sellingPrice?.message as string}>
              <Controller
                name="sellingPrice"
                control={control}
                render={({ field }) => (
                  <Input id="sellingPrice" type="number" inputMode="decimal" step="0.01" placeholder="5.50" min={0} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? null : parseFloat(e.target.value))} />
                )}
              />
            </Field>

            <Field label="GST rate (%)" error={errors.defaultGstRate?.message as string} tooltip="Default GST rate applied on invoices">
              <Controller
                name="defaultGstRate"
                control={control}
                render={({ field }) => (
                  <Select value={String(field.value ?? 12)} onValueChange={(v) => field.onChange(Number(v))}>
                    <SelectTrigger aria-label="GST rate">
                      <SelectValue placeholder="12%" />
                    </SelectTrigger>
                    <SelectContent>
                      {GST_RATES.map((r) => (
                        <SelectItem key={r} value={String(r)} className="text-small">{r}%</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="HSN code" htmlFor="hsnCode" error={errors.hsnCode?.message} tooltip="Harmonised System of Nomenclature code">
              <Input id="hsnCode" placeholder="21069099" {...register("hsnCode")} className="font-mono" />
            </Field>

            <Field label="Unit" htmlFor="unit" error={errors.unit?.message}>
              <Input id="unit" placeholder="Strip, Bottle, Sachet" {...register("unit")} />
            </Field>

            <Field label="Pack size" htmlFor="packSize" error={errors.packSize?.message}>
              <Input id="packSize" placeholder="60 Tablets/Bottle" {...register("packSize")} />
            </Field>
          </div>
        </FormSection>

        {/* Quality */}
        <FormSection title="Quality & Compliance">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Shelf life (months)" htmlFor="shelfLife" error={errors.shelfLife?.message as string}>
              <Controller
                name="shelfLife"
                control={control}
                render={({ field }) => (
                  <Input id="shelfLife" type="number" inputMode="numeric" placeholder="24" min={0} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? null : parseInt(e.target.value, 10))} />
                )}
              />
            </Field>

            <Field label="FSSAI approval no." htmlFor="fssaiApprovalNo" error={errors.fssaiApprovalNo?.message}>
              <Input id="fssaiApprovalNo" placeholder="FSSAI-12345678901234" {...register("fssaiApprovalNo")} className="font-mono" />
            </Field>

            <div className="md:col-span-2">
              <Field label="Storage conditions" htmlFor="storageConditions" error={errors.storageConditions?.message}>
                <Input id="storageConditions" placeholder="Store below 25°C, away from moisture and light" {...register("storageConditions")} />
              </Field>
            </div>

            <Field label="MSDS URL" htmlFor="msdsUrl" error={errors.msdsUrl?.message}>
              <Input id="msdsUrl" type="url" placeholder="https://..." {...register("msdsUrl")} />
            </Field>

            <Field label="COA required" tooltip="Certificate of Analysis required for each batch">
              <div className="flex items-center gap-3 h-9">
                <Controller
                  name="coaRequired"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      id="coaRequired"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <Label htmlFor="coaRequired" className="text-small cursor-pointer bg-white">
                  COA required for each batch
                </Label>
              </div>
            </Field>
          </div>
        </FormSection>

        {/* Stock limits */}
        <FormSection title="Stock Limits" collapsible defaultOpen={!!(defaultValues?.minStockLevel || defaultValues?.maxStockLevel)}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Min stock level" htmlFor="minStockLevel" error={errors.minStockLevel?.message as string}>
              <Controller
                name="minStockLevel"
                control={control}
                render={({ field }) => (
                  <Input id="minStockLevel" type="number" inputMode="numeric" placeholder="1000" min={0} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? null : parseInt(e.target.value, 10))} />
                )}
              />
            </Field>

            <Field label="Max stock level" htmlFor="maxStockLevel" error={errors.maxStockLevel?.message as string}>
              <Controller
                name="maxStockLevel"
                control={control}
                render={({ field }) => (
                  <Input id="maxStockLevel" type="number" inputMode="numeric" placeholder="50000" min={0} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? null : parseInt(e.target.value, 10))} />
                )}
              />
            </Field>
          </div>
        </FormSection>

        {/* Relationships */}
        <FormSection title="Linked Records" collapsible defaultOpen={!!(defaultValues?.formulationId || defaultValues?.customerId)}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Formulation picker */}
            <Field label="Formulation" error={errors.formulationId?.message} tooltip="Optional — links this product to a manufacturing formulation">
              <Controller
                name="formulationId"
                control={control}
                render={({ field }) => (
                  <div className="flex gap-1">
                    <Popover open={formulationOpen} onOpenChange={setFormulationOpen}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          role="combobox"
                          aria-expanded={formulationOpen}
                          className={cn(
                            "flex h-9 w-full items-center justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-small shadow-sm",
                            "focus:outline-none focus:ring-1 focus:ring-[var(--color-border-focus)]",
                            !field.value && "text-[var(--color-foreground-subtle)]",
                          )}
                        >
                          <span className="truncate">
                            {selectedFormulation ? `${selectedFormulation.name}${selectedFormulation.code ? ` (${selectedFormulation.code})` : ""}` : "Select formulation…"}
                          </span>
                          <ChevronsUpDown size={14} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[320px] p-0" align="start">
                        <Command shouldFilter={false}>
                          <CommandInput
                            placeholder="Search formulations…"
                            value={formulationSearch}
                            onValueChange={setFormulationSearch}
                          />
                          <CommandList>
                            <CommandEmpty>No formulations found.</CommandEmpty>
                            <CommandGroup>
                              {formulations.map((f) => (
                                <CommandItem
                                  key={f.id}
                                  value={f.id}
                                  onSelect={() => {
                                    field.onChange(f.id === field.value ? "" : f.id);
                                    setFormulationOpen(false);
                                  }}
                                  className="text-small"
                                >
                                  <Check size={13} className={cn("mr-2 shrink-0", field.value === f.id ? "opacity-100" : "opacity-0")} />
                                  <span className="font-medium">{f.name}</span>
                                  {f.code && <span className="ml-1 text-[var(--color-foreground-subtle)]">· {f.code}</span>}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    {field.value && (
                      <Button type="button" variant="ghost" size="sm" className="h-9 w-9 p-0 shrink-0" onClick={() => field.onChange("")} aria-label="Clear formulation">
                        <X size={13} />
                      </Button>
                    )}
                  </div>
                )}
              />
            </Field>

            {/* Customer picker */}
            <Field label="Customer" error={errors.customerId?.message} tooltip="Optional — marks this as a customer-specific product">
              <Controller
                name="customerId"
                control={control}
                render={({ field }) => (
                  <div className="flex gap-1">
                    <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          role="combobox"
                          aria-expanded={customerOpen}
                          className={cn(
                            "flex h-9 w-full items-center justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-small shadow-sm",
                            "focus:outline-none focus:ring-1 focus:ring-[var(--color-border-focus)]",
                            !field.value && "text-[var(--color-foreground-subtle)]",
                          )}
                        >
                          <span className="truncate">
                            {selectedCustomer ? selectedCustomer.name : "Select customer…"}
                          </span>
                          <ChevronsUpDown size={14} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[320px] p-0" align="start">
                        <Command shouldFilter={false}>
                          <CommandInput
                            placeholder="Search customers…"
                            value={customerSearch}
                            onValueChange={setCustomerSearch}
                          />
                          <CommandList>
                            <CommandEmpty>No customers found.</CommandEmpty>
                            <CommandGroup>
                              {customers.map((c) => (
                                <CommandItem
                                  key={c.id}
                                  value={c.id}
                                  onSelect={() => {
                                    field.onChange(c.id === field.value ? "" : c.id);
                                    setCustomerOpen(false);
                                  }}
                                  className="text-small"
                                >
                                  <Check size={13} className={cn("mr-2 shrink-0", field.value === c.id ? "opacity-100" : "opacity-0")} />
                                  {c.name}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    {field.value && (
                      <Button type="button" variant="ghost" size="sm" className="h-9 w-9 p-0 shrink-0" onClick={() => field.onChange("")} aria-label="Clear customer">
                        <X size={13} />
                      </Button>
                    )}
                  </div>
                )}
              />
            </Field>
          </div>
        </FormSection>
      </div>

      {/* Sticky submit bar */}
      <div className="fixed bottom-0 right-0 z-10 flex items-center justify-end gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
        style={{ left: "var(--sidebar-width, 240px)" }}>
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
          {mode === "create" ? "Create Product" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
