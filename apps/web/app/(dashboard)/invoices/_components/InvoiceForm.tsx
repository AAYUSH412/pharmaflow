"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, Controller, type Resolver } from "react-hook-form";
import { useDirtyFormGuard } from "@/hooks/useDirtyFormGuard";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Loader2 } from "lucide-react";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CustomerCombobox } from "@/components/shared/CustomerCombobox";
import { useCustomer } from "@/lib/queries/customers";
import { useCompanySettings } from "@/lib/queries/company-settings";
import { computeGST } from "@/lib/gst";
import { getStateCode } from "@/lib/gst-state-codes";
import { invoiceSchema, type InvoiceFormValues } from "@/schemas/invoice";
import type { Invoice } from "@/types/invoice";
import { InvoiceGSTSummary } from "./InvoiceGSTSummary";
import { applyApiErrors } from "@/lib/form-errors";
import { InvoiceLineItemsArray } from "./InvoiceLineItemsArray";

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

function todayISO() { return new Date().toISOString().split("T")[0]; }
function defaultDueDate() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split("T")[0];
}

interface InvoiceFormProps {
  defaultValues?: Partial<Invoice>;
  onSubmit: (data: InvoiceFormValues) => Promise<void>;
  isSubmitting: boolean;
  mode: "create" | "edit";
}

export function InvoiceForm({ defaultValues, onSubmit, isSubmitting, mode }: InvoiceFormProps) {
  const router = useRouter();
  const { data: companySettings } = useCompanySettings();
  const companyStateCode = companySettings?.stateCode ?? "24";

  const {
    register, handleSubmit, control, setValue, setError, formState: { errors, isDirty },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema) as Resolver<InvoiceFormValues>,
    defaultValues: {
      customerId: defaultValues?.customerId ?? "",
      invoiceDate: defaultValues?.invoiceDate
        ? new Date(defaultValues.invoiceDate).toISOString().split("T")[0]
        : todayISO(),
      dueDate: defaultValues?.dueDate
        ? new Date(defaultValues.dueDate).toISOString().split("T")[0]
        : defaultDueDate(),
      discount: defaultValues?.discount ?? 0,
      shippingCost: defaultValues?.shippingCost ?? 0,
      placeOfSupply: defaultValues?.placeOfSupply ?? companyStateCode,
      shippingAddress: defaultValues?.shippingAddress ?? "",
      notes: defaultValues?.notes ?? "",
      reverseCharge: defaultValues?.reverseCharge ?? false,
      eWayBillNo: defaultValues?.eWayBillNo ?? "",
      dispatchDate: defaultValues?.dispatchDate
        ? new Date(defaultValues.dispatchDate).toISOString().split("T")[0]
        : "",
      vehicleNo: defaultValues?.vehicleNo ?? "",
      items: defaultValues?.items?.length
        ? defaultValues.items.map((i) => ({
            productName: i.productName,
            productId: i.productId ?? "",
            hsnCode: i.hsnCode ?? "",
            quantity: i.quantity,
            unit: i.unit,
            unitPrice: i.unitPrice,
            gstRate: i.gstRate,
          }))
        : [{ productName: "", productId: "", hsnCode: "", quantity: 0, unit: "pcs", unitPrice: 0, gstRate: 18 }],
    },
  });

  useDirtyFormGuard(isDirty);

  const watchedItems = useWatch({ control, name: "items" });
  const watchedDiscount = useWatch({ control, name: "discount" });
  const watchedShipping = useWatch({ control, name: "shippingCost" });
  const watchedCustomer = useWatch({ control, name: "customerId" });
  const watchedPlaceOfSupply = useWatch({ control, name: "placeOfSupply" });
  const watchedInvoiceDate = useWatch({ control, name: "invoiceDate" });
  const watchedDueDate = useWatch({ control, name: "dueDate" });

  const { data: selectedCustomer } = useCustomer(watchedCustomer ?? "");
  const isIntraState = (watchedPlaceOfSupply || companyStateCode) === companyStateCode;

  // Auto-derive Place of Supply from customer state
  useEffect(() => {
    if (selectedCustomer?.state) {
      const code = getStateCode(selectedCustomer.state);
      if (code) {
        setValue("placeOfSupply", code, { shouldValidate: true, shouldDirty: false });
      }
    }
  }, [selectedCustomer, setValue]);

  const gstTotals = computeGST(
    watchedItems ?? [],
    Number(watchedDiscount) || 0,
    Number(watchedShipping) || 0,
    isIntraState,
  );

  const dueDateWarning = watchedInvoiceDate && watchedDueDate && watchedDueDate < watchedInvoiceDate;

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

        {/* Invoice Details */}
        <FormSection title="Invoice Details">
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

            <Field label="Invoice date" required htmlFor="invoiceDate" error={errors.invoiceDate?.message}>
              <Input id="invoiceDate" type="date" {...register("invoiceDate")} aria-invalid={!!errors.invoiceDate} />
            </Field>

            <Field
              label="Due date"
              htmlFor="dueDate"
              error={errors.dueDate?.message}
              tooltip="Payment expected by this date"
            >
              <Input id="dueDate" type="date" {...register("dueDate")} aria-invalid={!!errors.dueDate} />
              {dueDateWarning && (
                <div className="flex items-center gap-1.5 text-caption text-[var(--color-warning-foreground)]">
                  <AlertTriangle size={11} aria-hidden="true" />
                  Due date is before invoice date
                </div>
              )}
            </Field>

            <Field
              label="Place of supply"
              htmlFor="placeOfSupply"
              error={errors.placeOfSupply?.message}
              tooltip="2-digit GST state code — determines CGST+SGST vs IGST"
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
          </div>

          {selectedCustomer && (
            <div className="mt-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3">
              <p className="text-caption font-medium text-[var(--color-foreground-subtle)] uppercase tracking-wide mb-1">Bill To</p>
              <p className="text-small font-medium text-[var(--color-foreground)]">{selectedCustomer.name}</p>
              {selectedCustomer.gstin && (
                <p className="text-caption font-mono text-[var(--color-foreground-muted)]">GSTIN: {selectedCustomer.gstin}</p>
              )}
              {selectedCustomer.address && (
                <p className="text-caption text-[var(--color-foreground-muted)]">
                  {[selectedCustomer.address, selectedCustomer.city, selectedCustomer.state, selectedCustomer.pincode].filter(Boolean).join(", ")}
                </p>
              )}
            </div>
          )}
        </FormSection>

        {/* Line Items */}
        <FormSection title="Line Items">
          <InvoiceLineItemsArray control={control} register={register as never} errors={errors} setValue={setValue} />
        </FormSection>

        {/* Pricing & GST */}
        <FormSection title="Pricing & GST">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Discount (Rs.)" htmlFor="discount" error={errors.discount?.message as string}>
                  <Controller
                    name="discount"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="discount"
                        type="number" inputMode="decimal" step="0.01" placeholder="0.00" min={0}
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                        className="font-mono"
                      />
                    )}
                  />
                </Field>

                <Field label="Shipping (Rs.)" htmlFor="shippingCost" error={errors.shippingCost?.message as string}>
                  <Controller
                    name="shippingCost"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="shippingCost"
                        type="number" inputMode="decimal" step="0.01" placeholder="0.00" min={0}
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                        className="font-mono"
                      />
                    )}
                  />
                </Field>
              </div>

              <Field label="Shipping address" htmlFor="shippingAddress" error={errors.shippingAddress?.message}>
                <Textarea
                  id="shippingAddress"
                  rows={2}
                  placeholder="Leave blank to use customer's registered address"
                  {...register("shippingAddress")}
                  className="resize-none text-small"
                />
              </Field>
            </div>

            <InvoiceGSTSummary totals={gstTotals} />
          </div>
        </FormSection>

        {/* eWay Bill & Dispatch */}
        <FormSection title="eWay Bill & Dispatch" collapsible defaultOpen={!!(defaultValues?.eWayBillNo || defaultValues?.vehicleNo)}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Field
              label="eWay Bill No."
              htmlFor="eWayBillNo"
              error={errors.eWayBillNo?.message}
              tooltip="12-digit eWay Bill number generated on the GST portal"
            >
              <Input id="eWayBillNo" placeholder="320900XXXXXXXXXX" {...register("eWayBillNo")} className="font-mono text-small" />
            </Field>

            <Field label="Dispatch date" htmlFor="dispatchDate" error={errors.dispatchDate?.message}>
              <Input id="dispatchDate" type="date" {...register("dispatchDate")} />
            </Field>

            <Field
              label="Vehicle No."
              htmlFor="vehicleNo"
              error={errors.vehicleNo?.message}
              tooltip="Vehicle registration number for road transport"
            >
              <Input id="vehicleNo" placeholder="MH 04 AB 1234" {...register("vehicleNo")} className="font-mono text-small" />
            </Field>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Controller
              name="reverseCharge"
              control={control}
              render={({ field }) => (
                <input
                  id="reverseCharge"
                  type="checkbox"
                  checked={!!field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--color-border-strong)] accent-[var(--color-primary)]"
                />
              )}
            />
            <Label htmlFor="reverseCharge" className="text-small cursor-pointer">
              Reverse charge applicable
            </Label>
            <InfoTooltip text="Check if reverse charge mechanism applies (GST to be paid by recipient)" />
          </div>
        </FormSection>

        {/* Notes */}
        <FormSection title="Notes" collapsible defaultOpen={!!defaultValues?.notes}>
          <Field label="Notes" htmlFor="notes" error={errors.notes?.message}>
            <Textarea
              id="notes"
              rows={3}
              placeholder="Payment terms, delivery instructions, or any other notes…"
              {...register("notes")}
              className="resize-none text-small"
            />
          </Field>
          <p className="mt-2 text-caption text-[var(--color-foreground-subtle)]">
            Standard terms &amp; conditions from Company Settings will be included on the PDF automatically.
          </p>
        </FormSection>

        {mode === "create" && (
          <div className="flex items-start gap-3 rounded-xl border border-[var(--color-warning-tint)] bg-[var(--color-warning-tint)] px-4 py-3">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-warning-foreground)]" aria-hidden="true" />
            <p className="text-small text-[var(--color-warning-foreground)]">
              <span className="font-semibold">Invoice is created as DRAFT.</span>{" "}
              Generating a PDF will permanently finalize it and lock all further editing.
            </p>
          </div>
        )}
      </div>

      {/* Sticky submit bar */}
      <div
        className="fixed bottom-0 right-0 z-10 flex items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
        style={{ left: "var(--sidebar-width, 240px)" }}
      >
        <p className="font-mono text-small text-[var(--color-foreground-muted)]">
          Total:{" "}
          <span className="font-semibold text-[var(--color-foreground)]">
            {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(gstTotals.total)}
          </span>
        </p>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {mode === "create" ? "Create Invoice" : "Save Changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
