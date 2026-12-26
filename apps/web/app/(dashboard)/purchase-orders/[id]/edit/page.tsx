"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { usePurchaseOrder, useUpdatePurchaseOrder } from "@/lib/queries/purchase-orders";
import { TRANSPORT_MODES } from "@/schemas/purchase-order";

// Header-only edit schema (no items — backend doesn't support item updates via PUT)
const editSchema = z.object({
  expectedDate: z.string().optional().or(z.literal("")),
  discount: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().min(0)),
  shippingCost: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().min(0)),
  placeOfSupply: z.string().max(5).optional().or(z.literal("")),
  notes: z.string().max(2000).optional().or(z.literal("")),
  isReverseCharge: z.boolean().optional(),
  transportName: z.string().max(100).optional().or(z.literal("")),
  transportMode: z.string().max(20).optional().or(z.literal("")),
  transportVehicleNo: z.string().max(30).optional().or(z.literal("")),
  eWayBillNo: z.string().max(50).optional().or(z.literal("")),
});

type EditFormValues = z.infer<typeof editSchema>;

function Field({
  label, tooltip, error, children, htmlFor,
}: {
  label: string; tooltip?: string; error?: string; children: React.ReactNode; htmlFor?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <Label htmlFor={htmlFor} className="text-small font-medium">{label}</Label>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      {children}
      {error && <p className="text-caption text-[var(--color-danger)]" role="alert">{error}</p>}
    </div>
  );
}

export default function EditPurchaseOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: po, isLoading, isError, refetch } = usePurchaseOrder(id);
  const updateMutation = useUpdatePurchaseOrder(id);

  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema) as Resolver<EditFormValues>,
    values: po ? {
      expectedDate: po.expectedDate ? new Date(po.expectedDate).toISOString().split("T")[0] : "",
      discount: po.discount ?? 0,
      shippingCost: po.shippingCost ?? 0,
      placeOfSupply: po.placeOfSupply ?? "",
      notes: po.notes ?? "",
      isReverseCharge: po.isReverseCharge,
      transportName: po.transportName ?? "",
      transportMode: po.transportMode ?? "",
      transportVehicleNo: po.transportVehicleNo ?? "",
      eWayBillNo: po.eWayBillNo ?? "",
    } : undefined,
  });

  async function onSubmit(data: EditFormValues) {
    await updateMutation.mutateAsync({
      expectedDate: data.expectedDate ? new Date(data.expectedDate).toISOString() : undefined,
      discount: data.discount > 0 ? data.discount : undefined,
      shippingCost: data.shippingCost > 0 ? data.shippingCost : undefined,
      placeOfSupply: data.placeOfSupply || undefined,
      notes: data.notes || undefined,
      isReverseCharge: data.isReverseCharge,
      transportName: data.transportName || undefined,
      transportMode: data.transportMode || undefined,
      transportVehicleNo: data.transportVehicleNo || undefined,
      eWayBillNo: data.eWayBillNo || undefined,
    });
    router.push(`/purchase-orders/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !po) return (
    <ErrorState
      description="Could not load purchase order."
      retry={refetch}
      action={{ label: "Back", onClick: () => router.push("/purchase-orders") }}
    />
  );

  if (po.status !== "DRAFT") return (
    <ErrorState
      description={`${po.poNumber} is ${po.status} and cannot be edited. Only DRAFT purchase orders can be modified.`}
      action={{ label: "Back to PO", onClick: () => router.push(`/purchase-orders/${id}`) }}
    />
  );

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="Edit Purchase Order"
        description={`Editing ${po.poNumber} — ${po.supplier.name}`}
        breadcrumb={[
          { label: "Purchase Orders", href: "/purchase-orders" },
          { label: po.poNumber, href: `/purchase-orders/${id}` },
          { label: "Edit" },
        ]}
      />

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-warning-tint)] px-4 py-3 text-small text-[var(--color-warning-foreground)]">
        Line items cannot be changed after PO creation. Only the order details below can be edited.
        To change line items, delete this PO and create a new one.
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-5">
          <FormSection title="Order Details">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Field label="Expected delivery date" htmlFor="expectedDate" error={errors.expectedDate?.message}>
                <Input id="expectedDate" type="date" {...register("expectedDate")} />
              </Field>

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

              <Field
                label="Place of supply"
                htmlFor="placeOfSupply"
                error={errors.placeOfSupply?.message}
                tooltip="2-digit GST state code"
              >
                <Input id="placeOfSupply" maxLength={2} {...register("placeOfSupply")} className="font-mono w-20" />
              </Field>

              <div className="flex items-center gap-2 pt-6">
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
          </FormSection>

          <FormSection title="Transport &amp; eWay Bill" collapsible defaultOpen={!!(po.transportName || po.eWayBillNo)}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Field label="Transporter name" htmlFor="transportName">
                <Input id="transportName" placeholder="Express Logistics" {...register("transportName")} className="text-small" />
              </Field>

              <Field label="Transport mode">
                <Controller
                  name="transportMode"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value || ""} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                      <SelectTrigger><SelectValue placeholder="Select mode…" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none" className="text-small text-[var(--color-foreground-subtle)]">— None —</SelectItem>
                        {TRANSPORT_MODES.map((m) => (
                          <SelectItem key={m} value={m} className="text-small">{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Vehicle No." htmlFor="transportVehicleNo">
                <Input id="transportVehicleNo" placeholder="MH 04 AB 1234" {...register("transportVehicleNo")} className="font-mono text-small" />
              </Field>

              <Field label="eWay Bill No." htmlFor="eWayBillNo" tooltip="12-digit eWay Bill number">
                <Input id="eWayBillNo" placeholder="320900XXXXXXXXXX" {...register("eWayBillNo")} className="font-mono text-small" />
              </Field>
            </div>
          </FormSection>

          <FormSection title="Notes" collapsible defaultOpen={!!po.notes}>
            <Textarea
              id="notes"
              rows={3}
              placeholder="Delivery instructions or notes…"
              {...register("notes")}
              className="resize-none text-small"
            />
          </FormSection>
        </div>

        {/* Sticky bar */}
        <div
          className="fixed bottom-0 right-0 z-10 flex items-center justify-end gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
          style={{ left: "var(--sidebar-width, 240px)" }}
        >
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
