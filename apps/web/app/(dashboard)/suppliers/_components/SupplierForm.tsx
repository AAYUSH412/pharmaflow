"use client";

import { useRouter } from "next/navigation";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { useDirtyFormGuard } from "@/hooks/useDirtyFormGuard";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { FormSection } from "@/components/shared/FormSection";
import { GSTINInput } from "@/components/shared/GSTINInput";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { INDIAN_STATES } from "@/lib/constants";
import { supplierSchema, type SupplierFormValues } from "@/schemas/supplier";
import { applyApiErrors } from "@/lib/form-errors";
import type { Supplier } from "@/types/supplier";

// ─── Field wrapper ────────────────────────────────────────────────────────────
function Field({
  label,
  required,
  tooltip,
  error,
  children,
  htmlFor,
}: {
  label: string;
  required?: boolean;
  tooltip?: string;
  error?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <Label htmlFor={htmlFor} className="text-small font-medium">
          {label}
          {required && (
            <span className="ml-0.5 text-[var(--color-danger)]" aria-hidden="true">
              *
            </span>
          )}
        </Label>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      {children}
      {error && (
        <p className="text-caption text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface SupplierFormProps {
  defaultValues?: Partial<Supplier>;
  onSubmit: (data: SupplierFormValues) => Promise<void>;
  isSubmitting: boolean;
  mode: "create" | "edit";
}

// ─── Component ────────────────────────────────────────────────────────────────
export function SupplierForm({
  defaultValues,
  onSubmit,
  isSubmitting,
  mode,
}: SupplierFormProps) {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isDirty },
  } = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema) as Resolver<SupplierFormValues>,
    defaultValues: {
      name: defaultValues?.name ?? "",
      contactPerson: defaultValues?.contactPerson ?? "",
      email: defaultValues?.email ?? "",
      phone: defaultValues?.phone ?? "",
      address: defaultValues?.address ?? "",
      city: defaultValues?.city ?? "",
      state: defaultValues?.state ?? undefined,
      pincode: defaultValues?.pincode ?? "",
      gstin: defaultValues?.gstin ?? "",
      pan: defaultValues?.pan ?? "",
      paymentTerms: defaultValues?.paymentTerms ?? undefined,
      creditLimit: defaultValues?.creditLimit ?? undefined,
      rating: defaultValues?.rating ?? undefined,
      notes: defaultValues?.notes ?? "",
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
      {/* ── Sections ──────────────────────────────────────────────────────── */}
      <div className="space-y-5 pb-24">

        {/* Basic Information */}
        <FormSection title="Basic Information">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Supplier name" required htmlFor="name" error={errors.name?.message}>
              <Input
                id="name"
                autoFocus={mode === "create"}
                placeholder="JK Botanicals Pvt. Ltd."
                {...register("name")}
                aria-invalid={!!errors.name}
              />
            </Field>

            <Field label="Contact person" htmlFor="contactPerson" error={errors.contactPerson?.message}>
              <Input
                id="contactPerson"
                placeholder="Ajay Sable"
                {...register("contactPerson")}
              />
            </Field>

            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                placeholder="ajay@jkbotanicals.com"
                {...register("email")}
                aria-invalid={!!errors.email}
              />
            </Field>

            <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
              <Input
                id="phone"
                type="tel"
                placeholder="98765 43210"
                {...register("phone")}
              />
            </Field>
          </div>
        </FormSection>

        {/* Address */}
        <FormSection title="Address">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Field label="Street address" htmlFor="address" error={errors.address?.message}>
                <Input
                  id="address"
                  placeholder="Plot No. 123, Industrial Area"
                  {...register("address")}
                />
              </Field>
            </div>

            <Field label="City" htmlFor="city" error={errors.city?.message}>
              <Input
                id="city"
                placeholder="Navi Mumbai"
                {...register("city")}
              />
            </Field>

            <Field label="State" error={errors.state?.message}>
              <Controller
                name="state"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value ?? ""}
                    onValueChange={(v) => field.onChange(v || null)}
                  >
                    <SelectTrigger aria-label="State">
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                    <SelectContent>
                      {INDIAN_STATES.map((s) => (
                        <SelectItem key={s} value={s} className="text-small">
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="Pincode" htmlFor="pincode" error={errors.pincode?.message}>
              <Input
                id="pincode"
                placeholder="400614"
                maxLength={6}
                {...register("pincode")}
                aria-invalid={!!errors.pincode}
              />
            </Field>
          </div>
        </FormSection>

        {/* Tax & Registration */}
        <FormSection title="Tax & Registration">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field
              label="GSTIN"
              htmlFor="gstin"
              error={errors.gstin?.message}
              tooltip="15-character Goods and Services Tax Identification Number"
            >
              <Controller
                name="gstin"
                control={control}
                render={({ field }) => (
                  <GSTINInput
                    id="gstin"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    aria-invalid={!!errors.gstin}
                  />
                )}
              />
            </Field>

            <Field
              label="PAN"
              htmlFor="pan"
              error={errors.pan?.message}
              tooltip="10-character Permanent Account Number"
            >
              <Input
                id="pan"
                placeholder="AABCS1234C"
                maxLength={10}
                {...register("pan")}
                className="font-mono tracking-widest uppercase"
                onChange={(e) => {
                  e.target.value = e.target.value.toUpperCase();
                  register("pan").onChange(e);
                }}
                aria-invalid={!!errors.pan}
              />
            </Field>
          </div>
        </FormSection>

        {/* Business Terms */}
        <FormSection title="Business Terms">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field
              label="Payment terms (days)"
              htmlFor="paymentTerms"
              error={errors.paymentTerms?.message as string}
              tooltip="Net payment days — e.g. 30 means NET-30"
            >
              <Controller
                name="paymentTerms"
                control={control}
                render={({ field }) => (
                  <Input
                    id="paymentTerms"
                    type="number"
                    inputMode="numeric"
                    placeholder="30"
                    min={0}
                    max={365}
                    value={field.value ?? ""}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value === "" ? null : parseInt(e.target.value, 10),
                      )
                    }
                    aria-invalid={!!errors.paymentTerms}
                  />
                )}
              />
            </Field>

            <Field
              label="Credit limit (₹)"
              htmlFor="creditLimit"
              error={errors.creditLimit?.message as string}
            >
              <Controller
                name="creditLimit"
                control={control}
                render={({ field }) => (
                  <Input
                    id="creditLimit"
                    type="number"
                    inputMode="decimal"
                    placeholder="5,00,000"
                    min={0}
                    value={field.value ?? ""}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value === "" ? null : parseFloat(e.target.value),
                      )
                    }
                    aria-invalid={!!errors.creditLimit}
                  />
                )}
              />
            </Field>

            <Field
              label="Rating (1–5)"
              htmlFor="rating"
              error={errors.rating?.message as string}
              tooltip="Internal quality / reliability rating"
            >
              <Controller
                name="rating"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value != null ? String(field.value) : ""}
                    onValueChange={(v) => field.onChange(v ? parseInt(v) : null)}
                  >
                    <SelectTrigger id="rating" aria-label="Rating">
                      <SelectValue placeholder="Select rating" />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <SelectItem key={n} value={String(n)} className="text-small">
                          {n} / 5
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>
        </FormSection>

        {/* Notes */}
        <FormSection title="Notes" collapsible defaultOpen={!!defaultValues?.notes}>
          <Field label="Internal notes" htmlFor="notes" error={errors.notes?.message}>
            <Textarea
              id="notes"
              rows={4}
              placeholder="Preferred supplier for botanical extracts. Reliable delivery."
              {...register("notes")}
              className="resize-none text-small"
            />
          </Field>
        </FormSection>
      </div>

      {/* ── Sticky submit bar ─────────────────────────────────────────────── */}
      <div className="fixed bottom-0 right-0 z-10 flex items-center justify-end gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
           style={{ left: "var(--sidebar-width, 240px)" }}>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
          {mode === "create" ? "Create Supplier" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
