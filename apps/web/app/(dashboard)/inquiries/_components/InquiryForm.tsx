"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, Controller, type Resolver } from "react-hook-form";
import { useDirtyFormGuard } from "@/hooks/useDirtyFormGuard";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useHotkeys } from "@/hooks/useHotkeys";
import { CustomerCombobox } from "@/components/shared/CustomerCombobox";
import { inquirySchema, INQUIRY_UNITS, INQUIRY_PRIORITIES, INQUIRY_SOURCES, type InquiryFormValues } from "@/schemas/inquiry";
import type { Inquiry } from "@/types/inquiry";
import { applyApiErrors } from "@/lib/form-errors";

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

interface InquiryFormProps {
  defaultValues?: Partial<Inquiry>;
  onSubmit: (data: InquiryFormValues) => Promise<void>;
  isSubmitting: boolean;
  mode: "create" | "edit";
}

export function InquiryForm({ defaultValues, onSubmit, isSubmitting, mode }: InquiryFormProps) {
  const router = useRouter();
  const {
    register, handleSubmit, control, setError, formState: { errors, isDirty },
  } = useForm<InquiryFormValues>({
    resolver: zodResolver(inquirySchema) as Resolver<InquiryFormValues>,
    defaultValues: {
      customerId: defaultValues?.customerId ?? "",
      subject: defaultValues?.subject ?? "",
      description: defaultValues?.description ?? "",
      status: defaultValues?.status ?? "NEW",
      priority: defaultValues?.priority ?? "MEDIUM",
      source: defaultValues?.source ?? "CALL",
      expectedDate: defaultValues?.expectedDate
        ? defaultValues.expectedDate.slice(0, 10)
        : undefined,
      items: defaultValues?.items?.length
        ? defaultValues.items.map((i) => ({
            productName: i.productName,
            quantity: i.quantity,
            unit: i.unit,
            targetPrice: i.targetPrice ?? undefined,
            notes: i.notes ?? "",
          }))
        : [{ productName: "", quantity: 0, unit: "kg", targetPrice: undefined, notes: "" }],
    },
  });

  useDirtyFormGuard(isDirty);

  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  // Cmd+Enter adds a new item row
  useHotkeys("mod+enter", () => {
    append({ productName: "", quantity: 0, unit: "kg", targetPrice: undefined, notes: "" });
  }, { ignoreInputs: false });

  function addItem() {
    append({ productName: "", quantity: 0, unit: "kg", targetPrice: undefined, notes: "" });
  }

  const itemsError = errors.items?.message ?? (errors.items?.root?.message);

  return (
    <form onSubmit={handleSubmit(async (data) => {
      try {
        await onSubmit(data);
      } catch (err) {
        applyApiErrors(err, setError);
      }
    })} noValidate>
      <div className="space-y-5 pb-24">

        {/* Basic Details */}
        <FormSection title="Inquiry Details">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Customer" required>
              <Controller
                name="customerId"
                control={control}
                render={({ field }) => (
                  <CustomerCombobox
                    value={field.value}
                    onChange={(id) => field.onChange(id)}
                    error={errors.customerId?.message}
                  />
                )}
              />
            </Field>

            <Field label="Subject" required htmlFor="subject" error={errors.subject?.message}>
              <Input id="subject" placeholder="Quotation for Joint Health Tablets" {...register("subject")} aria-invalid={!!errors.subject} />
            </Field>

            <div className="md:col-span-2">
              <Field label="Description" htmlFor="description" error={errors.description?.message}>
                <Textarea
                  id="description"
                  rows={2}
                  placeholder="Additional context about this inquiry…"
                  {...register("description")}
                  className="resize-none text-small"
                />
              </Field>
            </div>

            <Field label="Priority" error={errors.priority?.message}>
              <Controller
                name="priority"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Priority">
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent>
                      {INQUIRY_PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p} className="text-small">
                          {p.charAt(0) + p.slice(1).toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="Source" error={errors.source?.message}>
              <Controller
                name="source"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Source">
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      {INQUIRY_SOURCES.map((s) => (
                        <SelectItem key={s} value={s} className="text-small">
                          {s.replace(/_/g, " ").charAt(0) + s.replace(/_/g, " ").slice(1).toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="Expected date" htmlFor="expectedDate" error={errors.expectedDate?.message}>
              <Input
                id="expectedDate"
                type="date"
                {...register("expectedDate")}
              />
            </Field>
          </div>
        </FormSection>

        {/* Items — only shown on create; in edit mode items are managed on the inquiry detail page */}
        {mode === "create" && <FormSection title="Items">
          <div className="space-y-3">
            {itemsError && (
              <p className="text-caption text-[var(--color-danger)]" role="alert">{itemsError}</p>
            )}

            {/* Column headers */}
            <div className="hidden grid-cols-[1fr_100px_100px_120px_1fr_36px] gap-2 px-1 md:grid">
              {["Product / Material", "Qty", "Unit", "Target price", "Notes", ""].map((h) => (
                <span key={h} className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">
                  {h}
                </span>
              ))}
            </div>

            {fields.map((field, idx) => {
              const rowErrors = errors.items?.[idx];
              return (
                <div key={field.id} className="grid grid-cols-1 gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3 md:grid-cols-[1fr_100px_100px_120px_1fr_36px] md:items-start md:border-0 md:bg-transparent md:p-0">
                  {/* Product name */}
                  <div className="md:pt-0">
                    <Label className="text-caption text-[var(--color-foreground-subtle)] md:hidden">Product / Material *</Label>
                    <Input
                      placeholder="Glucosamine HCl"
                      {...register(`items.${idx}.productName`)}
                      aria-invalid={!!rowErrors?.productName}
                    />
                    {rowErrors?.productName && (
                      <p className="mt-0.5 text-caption text-[var(--color-danger)]">{rowErrors.productName.message}</p>
                    )}
                  </div>

                  {/* Quantity */}
                  <div>
                    <Label className="text-caption text-[var(--color-foreground-subtle)] md:hidden">Qty *</Label>
                    <Controller
                      name={`items.${idx}.quantity`}
                      control={control}
                      render={({ field: f }) => (
                        <Input
                          type="number"
                          inputMode="numeric"
                          placeholder="1000"
                          min={0}
                          value={f.value ?? ""}
                          onChange={(e) => f.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                          aria-invalid={!!rowErrors?.quantity}
                        />
                      )}
                    />
                    {rowErrors?.quantity && (
                      <p className="mt-0.5 text-caption text-[var(--color-danger)]">{rowErrors.quantity.message as string}</p>
                    )}
                  </div>

                  {/* Unit */}
                  <div>
                    <Label className="text-caption text-[var(--color-foreground-subtle)] md:hidden">Unit *</Label>
                    <Controller
                      name={`items.${idx}.unit`}
                      control={control}
                      render={({ field: f }) => (
                        <Select value={f.value} onValueChange={f.onChange}>
                          <SelectTrigger aria-label="Unit">
                            <SelectValue placeholder="Unit" />
                          </SelectTrigger>
                          <SelectContent>
                            {INQUIRY_UNITS.map((u) => (
                              <SelectItem key={u} value={u} className="text-small">{u}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  {/* Target price */}
                  <div>
                    <Label className="text-caption text-[var(--color-foreground-subtle)] md:hidden">Target price</Label>
                    <Controller
                      name={`items.${idx}.targetPrice`}
                      control={control}
                      render={({ field: f }) => (
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          placeholder="₹ / unit"
                          min={0}
                          value={f.value ?? ""}
                          onChange={(e) => f.onChange(e.target.value === "" ? null : parseFloat(e.target.value))}
                        />
                      )}
                    />
                  </div>

                  {/* Notes */}
                  <div>
                    <Label className="text-caption text-[var(--color-foreground-subtle)] md:hidden">Notes</Label>
                    <Input placeholder="Optional remarks" {...register(`items.${idx}.notes`)} />
                  </div>

                  {/* Remove */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 shrink-0 self-start p-0 text-[var(--color-foreground-subtle)] hover:text-[var(--color-danger)]"
                    onClick={() => fields.length > 1 && remove(idx)}
                    disabled={fields.length === 1}
                    aria-label={`Remove item ${idx + 1}`}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </Button>
                </div>
              );
            })}

            <div className="flex items-center gap-3 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={addItem}>
                <Plus size={13} /> Add Item
              </Button>
              <span className="text-caption text-[var(--color-foreground-subtle)]">
                or press <kbd className="rounded border border-[var(--color-border)] px-1 font-mono text-micro">⌘ Enter</kbd>
              </span>
            </div>
          </div>
        </FormSection>}
      </div>

      {/* Sticky submit */}
      <div className="fixed bottom-0 right-0 z-10 flex items-center justify-end gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
        style={{ left: "var(--sidebar-width, 240px)" }}>
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
          {mode === "create" ? "Create Inquiry" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
