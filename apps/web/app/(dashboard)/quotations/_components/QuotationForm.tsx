"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, Controller, type Resolver } from "react-hook-form";
import { useDirtyFormGuard } from "@/hooks/useDirtyFormGuard";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCustomer } from "@/lib/queries/customers";
import { CustomerCombobox } from "@/components/shared/CustomerCombobox";
import { useCompanySettings } from "@/lib/queries/company-settings";
import { getStateCode } from "@/lib/gst-state-codes";
import { quotationSchema, type QuotationFormValues } from "@/schemas/quotation";
import type { Quotation } from "@/types/quotation";
import { GSTSummary, computeGST } from "./GSTSummary";
import { applyApiErrors } from "@/lib/form-errors";
import { LineItemsArray } from "./LineItemsArray";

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

// Default valid-until = 30 days from today
function defaultValidUntil() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split("T")[0];
}

interface QuotationFormProps {
  defaultValues?: Partial<Quotation>;
  onSubmit: (data: QuotationFormValues) => Promise<void>;
  isSubmitting: boolean;
  mode: "create" | "edit";
}

export function QuotationForm({ defaultValues, onSubmit, isSubmitting, mode }: QuotationFormProps) {
  const router = useRouter();
  const { data: companySettings } = useCompanySettings();
  const companyStateCode = companySettings?.stateCode ?? "24";

  const {
    register, handleSubmit, control, setError, setValue, formState: { errors, isDirty },
  } = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationSchema) as Resolver<QuotationFormValues>,
    defaultValues: {
      customerId: defaultValues?.customerId ?? "",
      inquiryId: defaultValues?.inquiryId ?? "",
      validUntil: defaultValues?.validUntil
        ? new Date(defaultValues.validUntil).toISOString().split("T")[0]
        : defaultValidUntil(),
      discount: defaultValues?.discount ?? 0,
      shippingCost: defaultValues?.shippingCost ?? 0,
      placeOfSupply: defaultValues?.placeOfSupply ?? companyStateCode,
      notes: defaultValues?.notes ?? "",
      items: defaultValues?.items?.length
        ? defaultValues.items.map((i) => ({
            productName: i.productName,
            productId: (i as QuotationFormValues['items'][number]).productId ?? "",
            quantity: i.quantity,
            unit: i.unit,
            spec: i.spec ?? "",
            unitPrice: i.unitPrice,
            gstRate: i.gstRate,
            hsnCode: i.hsnCode ?? "",
            make: i.make ?? "",
            notes: i.notes ?? "",
          }))
        : [{ productName: "", productId: "", quantity: 0, unit: "kg", spec: "", unitPrice: 0, gstRate: 18, hsnCode: "", make: "", notes: "" }],
    },
  });

  useDirtyFormGuard(isDirty);

  // Live watches for GST summary
  const watchedItems = useWatch({ control, name: "items" });
  const watchedDiscount = useWatch({ control, name: "discount" });
  const watchedShipping = useWatch({ control, name: "shippingCost" });
  const watchedCustomer = useWatch({ control, name: "customerId" });
  const watchedPlaceOfSupply = useWatch({ control, name: "placeOfSupply" });

  // Determine intra/inter-state from customer state vs company state
  const { data: selectedCustomer } = useCustomer(watchedCustomer ?? "");

  // Auto-derive Place of Supply from customer state
  useEffect(() => {
    if (selectedCustomer?.state) {
      const code = getStateCode(selectedCustomer.state);
      if (code) {
        setValue("placeOfSupply", code, { shouldValidate: true, shouldDirty: false });
      }
    }
  }, [selectedCustomer, setValue]);

  const isIntraState = (() => {
    const pos = watchedPlaceOfSupply || companyStateCode;
    return pos === companyStateCode;
  })();

  const gstTotals = computeGST(
    watchedItems ?? [],
    Number(watchedDiscount) || 0,
    Number(watchedShipping) || 0,
    isIntraState,
  );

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

        {/* Basic Details */}
        <FormSection title="Quotation Details">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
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

            <Field
              label="Valid until"
              required
              htmlFor="validUntil"
              error={errors.validUntil?.message}
              tooltip="Date after which this quotation expires"
            >
              <Input id="validUntil" type="date" {...register("validUntil")} aria-invalid={!!errors.validUntil} />
            </Field>

            <Field
              label="Place of supply"
              htmlFor="placeOfSupply"
              error={errors.placeOfSupply?.message}
              tooltip="2-digit GST state code. Determines CGST+SGST vs IGST."
            >
              <div className="flex items-center gap-2">
                <Input
                  id="placeOfSupply"
                  placeholder={companyStateCode}
                  maxLength={2}
                  {...register("placeOfSupply")}
                  className="font-mono w-20"
                />
                <span className="text-caption text-[var(--color-foreground-subtle)]">
                  {isIntraState ? "→ CGST + SGST" : "→ IGST"}
                </span>
              </div>
            </Field>

            <Field
              label="Linked inquiry"
              htmlFor="inquiryId"
              error={errors.inquiryId?.message}
              tooltip="Optional — links this quotation to an existing inquiry"
            >
              <Input id="inquiryId" placeholder="Inquiry UUID (optional)" {...register("inquiryId")} className="font-mono text-small" />
            </Field>
          </div>
        </FormSection>

        {/* Line Items */}
        <FormSection title="Line Items">
          <LineItemsArray control={control} register={register as never} errors={errors} setValue={setValue} />
        </FormSection>

        {/* Pricing & GST */}
        <FormSection title="Pricing & GST">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Discount + Shipping */}
            <div className="grid grid-cols-2 gap-4">
              <Field label="Discount (₹)" htmlFor="discount" error={errors.discount?.message as string}>
                <Controller
                  name="discount"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="discount"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="0.00"
                      min={0}
                      value={field.value === 0 ? "" : (field.value ?? "")}
                      onChange={(e) => field.onChange(e.target.value === "" ? 0 : parseFloat(e.target.value))}
                      className="font-mono"
                    />
                  )}
                />
              </Field>

              <Field label="Shipping (₹)" htmlFor="shippingCost" error={errors.shippingCost?.message as string}>
                <Controller
                  name="shippingCost"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="shippingCost"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="0.00"
                      min={0}
                      value={field.value === 0 ? "" : (field.value ?? "")}
                      onChange={(e) => field.onChange(e.target.value === "" ? 0 : parseFloat(e.target.value))}
                      className="font-mono"
                    />
                  )}
                />
              </Field>

              {selectedCustomer && (
                <div className="col-span-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-2">
                  <p className="text-caption text-[var(--color-foreground-subtle)]">
                    Customer: <span className="font-medium text-[var(--color-foreground)]">{selectedCustomer.name}</span>
                    {selectedCustomer.city && ` · ${selectedCustomer.city}`}
                  </p>
                </div>
              )}
            </div>

            {/* Live GST summary */}
            <GSTSummary totals={gstTotals} />
          </div>
        </FormSection>

        {/* Notes */}
        <FormSection title="Notes & Terms" collapsible defaultOpen={!!defaultValues?.notes}>
          <div className="space-y-4">
            <Field label="Notes" htmlFor="notes" error={errors.notes?.message}>
              <Textarea
                id="notes"
                rows={4}
                placeholder="Payment terms, delivery details, or any other notes…"
                {...register("notes")}
                className="resize-none text-small"
              />
            </Field>
            <p className="text-caption text-[var(--color-foreground-subtle)]">
              Standard terms &amp; conditions from Company Settings will be included on the PDF automatically.
            </p>
          </div>
        </FormSection>
      </div>

      {/* Sticky submit bar */}
      <div className="fixed bottom-0 right-0 z-10 flex items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
        style={{ left: "var(--sidebar-width, 240px)" }}>
        <p className="font-mono text-small text-[var(--color-foreground-muted)]">
          Total: <span className="font-semibold text-[var(--color-foreground)]">
            {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(gstTotals.total)}
          </span>
        </p>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {mode === "create" ? "Create Quotation" : "Save Changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
