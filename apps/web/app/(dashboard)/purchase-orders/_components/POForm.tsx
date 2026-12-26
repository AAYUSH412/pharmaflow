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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useSupplier } from "@/lib/queries/suppliers";
import { SupplierCombobox } from "@/components/shared/SupplierCombobox";
import { useCompanySettings } from "@/lib/queries/company-settings";
import { computeGST } from "@/lib/gst";
import { getStateCode } from "@/lib/gst-state-codes";
import { purchaseOrderSchema, TRANSPORT_MODES, type POFormValues } from "@/schemas/purchase-order";
import type { PurchaseOrder } from "@/types/purchase-order";
import { InvoiceGSTSummary } from "../../invoices/_components/InvoiceGSTSummary";
import { applyApiErrors } from "@/lib/form-errors";
import { POLineItemsArray } from "./POLineItemsArray";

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

interface POFormProps {
  defaultValues?: Partial<PurchaseOrder>;
  onSubmit: (data: POFormValues) => Promise<void>;
  isSubmitting: boolean;
  mode: "create" | "edit";
}

export function POForm({ defaultValues, onSubmit, isSubmitting, mode }: POFormProps) {
  const router = useRouter();
  const { data: companySettings } = useCompanySettings();
  const companyStateCode = companySettings?.stateCode ?? "24";

  const {
    register, handleSubmit, control, setValue, setError, formState: { errors, isDirty },
  } = useForm<POFormValues>({
    resolver: zodResolver(purchaseOrderSchema) as Resolver<POFormValues>,
    defaultValues: {
      supplierId: defaultValues?.supplierId ?? "",
      expectedDate: defaultValues?.expectedDate
        ? new Date(defaultValues.expectedDate).toISOString().split("T")[0]
        : "",
      discount: defaultValues?.discount ?? 0,
      shippingCost: defaultValues?.shippingCost ?? 0,
      placeOfSupply: defaultValues?.placeOfSupply ?? companyStateCode,
      notes: defaultValues?.notes ?? "",
      isReverseCharge: defaultValues?.isReverseCharge ?? false,
      transportName: defaultValues?.transportName ?? "",
      transportMode: defaultValues?.transportMode ?? "",
      transportVehicleNo: defaultValues?.transportVehicleNo ?? "",
      eWayBillNo: defaultValues?.eWayBillNo ?? "",
      items: defaultValues?.items?.length
        ? defaultValues.items.map((i) => ({
            rawMaterialId: i.rawMaterialId ?? "",
            productName: i.productName,
            hsnCode: i.hsnCode ?? "",
            spec: i.spec ?? "",
            make: i.make ?? "",
            quantity: i.quantity,
            unit: i.unit,
            unitPrice: i.unitPrice,
            gstRate: i.gstRate,
          }))
        : [{
            rawMaterialId: "", productName: "", hsnCode: "", spec: "", make: "",
            quantity: 0, unit: "kg", unitPrice: 0, gstRate: 12,
          }],
    },
  });

  useDirtyFormGuard(isDirty);

  const watchedItems = useWatch({ control, name: "items" });
  const watchedDiscount = useWatch({ control, name: "discount" });
  const watchedShipping = useWatch({ control, name: "shippingCost" });
  const watchedSupplier = useWatch({ control, name: "supplierId" });
  const watchedPlaceOfSupply = useWatch({ control, name: "placeOfSupply" });

  const { data: selectedSupplier } = useSupplier(watchedSupplier ?? "");

  // Auto-derive Place of Supply from supplier state
  useEffect(() => {
    if (selectedSupplier?.state) {
      const code = getStateCode(selectedSupplier.state);
      if (code) {
        setValue("placeOfSupply", code, { shouldValidate: true, shouldDirty: false });
      }
    }
  }, [selectedSupplier, setValue]);

  const isIntraState = (watchedPlaceOfSupply || companyStateCode) === companyStateCode;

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

        {/* PO Details */}
        <FormSection title="Purchase Order Details">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Supplier" required>
              <Controller
                name="supplierId"
                control={control}
                render={({ field }) => (
                  <SupplierCombobox
                    value={field.value}
                    onChange={(id) => field.onChange(id)}
                    error={errors.supplierId?.message}
                  />
                )}
              />
            </Field>

            <Field
              label="Expected delivery date"
              htmlFor="expectedDate"
              error={errors.expectedDate?.message}
              tooltip="When you expect the goods to arrive"
            >
              <Input id="expectedDate" type="date" {...register("expectedDate")} />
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

          {selectedSupplier && (
            <div className="mt-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3">
              <p className="text-caption font-medium text-[var(--color-foreground-subtle)] uppercase tracking-wide mb-1">
                Supplier
              </p>
              <p className="text-small font-medium text-[var(--color-foreground)]">{selectedSupplier.name}</p>
              {selectedSupplier.gstin && (
                <p className="text-caption font-mono text-[var(--color-foreground-muted)]">GSTIN: {selectedSupplier.gstin}</p>
              )}
              {selectedSupplier.contactPerson && (
                <p className="text-caption text-[var(--color-foreground-muted)]">
                  Contact: {selectedSupplier.contactPerson}
                  {selectedSupplier.phone && ` · ${selectedSupplier.phone}`}
                </p>
              )}
            </div>
          )}
        </FormSection>

        {/* Line Items */}
        <FormSection title="Line Items">
          <p className="text-caption text-[var(--color-foreground-subtle)] mb-3">
            Search raw materials to auto-fill name, unit, and HSN. You can also type freely.
          </p>
          <POLineItemsArray
            control={control}
            register={register as never}
            errors={errors}
            setValue={setValue}
          />
        </FormSection>

        {/* Pricing & GST */}
        <FormSection title="Pricing & GST">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Discount (Rs.)" htmlFor="discount" error={errors.discount?.message as string}>
                <Controller
                  name="discount"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="discount"
                      type="number" inputMode="decimal" step="0.01" placeholder="0.00" min={0}
                      value={field.value === 0 ? "" : (field.value ?? "")}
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
                      value={field.value === 0 ? "" : (field.value ?? "")}
                      onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                      className="font-mono"
                    />
                  )}
                />
              </Field>

              <div className="col-span-2 flex items-center gap-2 pt-1">
                <Controller
                  name="isReverseCharge"
                  control={control}
                  render={({ field }) => (
                    <input
                      id="isReverseCharge"
                      type="checkbox"
                      checked={!!field.value}
                      onChange={(e) => field.onChange(e.target.checked)}
                      className="h-4 w-4 rounded border-[var(--color-border-strong)] accent-[var(--color-primary)]"
                    />
                  )}
                />
                <Label htmlFor="isReverseCharge" className="text-small cursor-pointer">
                  Reverse charge applicable
                </Label>
              </div>
            </div>

            <InvoiceGSTSummary totals={gstTotals} />
          </div>
        </FormSection>

        {/* Transport & eWay Bill */}
        <FormSection
          title="Transport & eWay Bill"
          collapsible
          defaultOpen={!!(defaultValues?.transportName || defaultValues?.eWayBillNo)}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Transporter name" htmlFor="transportName" error={errors.transportName?.message}>
              <Input id="transportName" placeholder="Express Logistics Pvt Ltd" {...register("transportName")} className="text-small" />
            </Field>

            <Field label="Transport mode" error={errors.transportMode?.message}>
              <Controller
                name="transportMode"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || ""} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select mode…" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="text-small text-[var(--color-foreground-subtle)]">
                        — None —
                      </SelectItem>
                      {TRANSPORT_MODES.map((m) => (
                        <SelectItem key={m} value={m} className="text-small">{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="Vehicle No." htmlFor="transportVehicleNo" error={errors.transportVehicleNo?.message}>
              <Input id="transportVehicleNo" placeholder="MH 04 AB 1234" {...register("transportVehicleNo")} className="font-mono text-small" />
            </Field>

            <Field
              label="eWay Bill No."
              htmlFor="eWayBillNo"
              error={errors.eWayBillNo?.message}
              tooltip="12-digit eWay Bill number from the GST portal"
            >
              <Input id="eWayBillNo" placeholder="320900XXXXXXXXXX" {...register("eWayBillNo")} className="font-mono text-small" />
            </Field>
          </div>
        </FormSection>

        {/* Notes */}
        <FormSection title="Notes" collapsible defaultOpen={!!defaultValues?.notes}>
          <Field label="Notes" htmlFor="notes" error={errors.notes?.message}>
            <Textarea
              id="notes"
              rows={3}
              placeholder="Delivery instructions, quality requirements, or other notes…"
              {...register("notes")}
              className="resize-none text-small"
            />
          </Field>
        </FormSection>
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
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {mode === "create" ? "Create PO" : "Save Changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
