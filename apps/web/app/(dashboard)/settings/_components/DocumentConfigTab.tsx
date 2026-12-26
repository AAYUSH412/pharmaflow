"use client";

import { AlertTriangle } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { FormSection } from "@/components/shared/FormSection";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CompanySettingsFormValues } from "@/schemas/company-settings";
import { SettingsField } from "./SettingsField";

export function DocumentConfigTab() {
  const {
    register,
    formState: { errors, dirtyFields },
  } = useFormContext<CompanySettingsFormValues>();

  const prefixDirty = ["poPrefix", "invoicePrefix", "quotationPrefix", "batchPrefix"].some(
    (f) => dirtyFields[f as keyof CompanySettingsFormValues],
  );

  return (
    <div className="space-y-5">
      {/* Document numbering */}
      <FormSection title="Document Number Prefixes">
        <p className="text-small text-[var(--color-foreground-muted)] mb-4">
          Prefixes used when generating document numbers (e.g.{" "}
          <span className="font-mono">PO/25-26/00001</span>).
        </p>
        {prefixDirty && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--color-warning-border,_theme(colors.amber.300))] bg-[var(--color-warning-tint,_theme(colors.amber.50))] px-3 py-2.5">
            <AlertTriangle size={14} className="mt-0.5 shrink-0 text-[var(--color-warning-foreground,_theme(colors.amber.700))]" aria-hidden="true" />
            <p className="text-caption text-[var(--color-warning-foreground,_theme(colors.amber.700))]">
              Changing a prefix will affect all new documents created after saving. Existing document numbers will not change.
            </p>
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <SettingsField label="Purchase Order" required htmlFor="poPrefix" error={errors.poPrefix?.message} tooltip="Prefix for PO numbers">
            <Input id="poPrefix" placeholder="PO-" {...register("poPrefix")} className="font-mono" aria-invalid={!!errors.poPrefix} />
          </SettingsField>

          <SettingsField label="Invoice" required htmlFor="invoicePrefix" error={errors.invoicePrefix?.message}>
            <Input id="invoicePrefix" placeholder="INV-" {...register("invoicePrefix")} className="font-mono" aria-invalid={!!errors.invoicePrefix} />
          </SettingsField>

          <SettingsField label="Quotation" required htmlFor="quotationPrefix" error={errors.quotationPrefix?.message}>
            <Input id="quotationPrefix" placeholder="QT-" {...register("quotationPrefix")} className="font-mono" aria-invalid={!!errors.quotationPrefix} />
          </SettingsField>

          <SettingsField label="Batch" required htmlFor="batchPrefix" error={errors.batchPrefix?.message}>
            <Input id="batchPrefix" placeholder="B-" {...register("batchPrefix")} className="font-mono" aria-invalid={!!errors.batchPrefix} />
          </SettingsField>
        </div>
      </FormSection>

      {/* Authorized signatory */}
      <FormSection title="Authorized Signatory">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SettingsField label="Name" htmlFor="authorizedSignatoryName" error={errors.authorizedSignatoryName?.message}>
            <Input id="authorizedSignatoryName" placeholder="Full name" {...register("authorizedSignatoryName")} />
          </SettingsField>

          <SettingsField label="Title" htmlFor="authorizedSignatoryTitle" error={errors.authorizedSignatoryTitle?.message}>
            <Input id="authorizedSignatoryTitle" placeholder="Authorized Signatory" {...register("authorizedSignatoryTitle")} />
          </SettingsField>
        </div>
      </FormSection>

      {/* Default document text */}
      <FormSection title="Default Document Text">
        <div className="grid grid-cols-1 gap-4">
          <SettingsField
            label="Default payment terms"
            htmlFor="defaultPaymentTerms"
            error={errors.defaultPaymentTerms?.message}
            tooltip="Printed on POs and invoices as the payment instruction"
          >
            <Input id="defaultPaymentTerms" placeholder="100% ADVANCED" {...register("defaultPaymentTerms")} />
          </SettingsField>

          <SettingsField
            label="Default delivery terms"
            htmlFor="defaultDeliveryTerms"
            error={errors.defaultDeliveryTerms?.message}
          >
            <Input id="defaultDeliveryTerms" placeholder="Ex-Works, Factory" {...register("defaultDeliveryTerms")} />
          </SettingsField>

          <SettingsField
            label="Default jurisdiction"
            htmlFor="defaultJurisdiction"
            error={errors.defaultJurisdiction?.message}
            tooltip="Legal jurisdiction clause printed on documents"
          >
            <Textarea
              id="defaultJurisdiction"
              rows={2}
              placeholder="SUBJECT TO AHMEDABAD JURISDICTION ONLY."
              {...register("defaultJurisdiction")}
              className="resize-none text-small"
            />
          </SettingsField>
        </div>
      </FormSection>
    </div>
  );
}
