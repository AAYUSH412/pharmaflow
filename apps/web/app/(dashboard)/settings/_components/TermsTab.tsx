"use client";

import { useFormContext, useFieldArray, type FieldArrayPath } from "react-hook-form";
import { GripVertical, Plus, RotateCcw, Trash2 } from "lucide-react";
import { FormSection } from "@/components/shared/FormSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useConfirm } from "@/hooks/useConfirm";
import { useResetTerms } from "@/lib/queries/company-settings";
import type { CompanySettingsFormValues } from "@/schemas/company-settings";
import { SettingsField } from "./SettingsField";

// ─── Single terms array editor ────────────────────────────────────────────────
function TermsEditor({
  fieldName,
  title,
  description,
  onReset,
  isResetting,
}: {
  fieldName: FieldArrayPath<CompanySettingsFormValues>;
  title: string;
  description?: string;
  onReset?: () => void;
  isResetting?: boolean;
}) {
  const {
    register,
    control,
    getValues,
    formState: { errors },
  } = useFormContext<CompanySettingsFormValues>();

  const { fields, append, remove } = useFieldArray({ control, name: fieldName });

  // Build error accessor safely
  const fieldErrors = (errors[fieldName] as Array<{ text?: { message?: string } } | undefined> | undefined);

  function addTerm() {
    // Use getValues (actual form data) not `fields` — fields[].id is RHF's internal UUID,
    // not the numeric id from the data, so Math.max on it would produce NaN.
    const currentItems = (getValues(fieldName) as Array<{ id: number }>) ?? [];
    const maxId = currentItems.length > 0
      ? Math.max(0, ...currentItems.map((item) => Number(item.id) || 0))
      : 0;
    append({ id: maxId + 1, text: "" } as never);
  }

  return (
    <FormSection
      title={title}
      collapsible
      defaultOpen={fieldName === "termsConditions"}
    >
      {description && (
        <p className="mb-4 text-small text-[var(--color-foreground-muted)]">{description}</p>
      )}

      <div className="space-y-2">
        {fields.length === 0 && (
          <p className="py-4 text-center text-small text-[var(--color-foreground-subtle)]">
            No terms added yet. Click "Add Term" to begin.
          </p>
        )}

        {fields.map((field, idx) => {
          const rowError = fieldErrors?.[idx]?.text?.message;
          return (
            <div key={field.id} className="flex items-start gap-2">
              {/* Drag handle placeholder (visual only) */}
              <div className="mt-2 shrink-0 text-[var(--color-foreground-subtle)]">
                <GripVertical size={14} aria-hidden="true" />
              </div>

              {/* Term number */}
              <span className="mt-2 shrink-0 w-5 text-right text-caption font-mono text-[var(--color-foreground-subtle)]">
                {idx + 1}.
              </span>

              <div className="flex-1">
                <SettingsField
                  label=""
                  htmlFor={`${fieldName}.${idx}.text`}
                  error={rowError}
                >
                  <Input
                    id={`${fieldName}.${idx}.text`}
                    placeholder="Enter term or condition…"
                    {...register(`${fieldName}.${idx}.text` as never)}
                    className="text-small"
                    aria-invalid={!!rowError}
                  />
                </SettingsField>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-0.5 h-8 w-8 shrink-0 p-0 text-[var(--color-foreground-subtle)] hover:text-[var(--color-danger)]"
                onClick={() => remove(idx)}
                aria-label={`Remove term ${idx + 1}`}
              >
                <Trash2 size={13} aria-hidden="true" />
              </Button>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={addTerm}>
          <Plus size={13} />
          Add Term
        </Button>

        {onReset && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            disabled={isResetting}
            className="text-[var(--color-foreground-muted)]"
          >
            <RotateCcw size={13} />
            Reset to defaults
          </Button>
        )}
      </div>
    </FormSection>
  );
}

// ─── Terms tab ────────────────────────────────────────────────────────────────
export function TermsTab() {
  const { reset: resetForm, getValues } = useFormContext<CompanySettingsFormValues>();
  const confirm = useConfirm();
  const resetMutation = useResetTerms();

  async function handleResetGeneral() {
    const ok = await confirm({
      title: "Reset general terms?",
      message: "This will replace your current general terms with the default terms. This cannot be undone.",
      confirmLabel: "Reset",
      variant: "destructive",
    });
    if (!ok) return;
    const updated = await resetMutation.mutateAsync();
    // Patch just termsConditions in the form
    resetForm(
      { ...getValues(), termsConditions: (updated.termsConditions as never) ?? [] },
      { keepDirty: false },
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-5 py-4">
        <p className="text-small text-[var(--color-foreground-muted)]">
          Terms defined here are the <strong>default</strong> values pre-filled when creating new documents.
          You can override them per-document when needed.
        </p>
      </div>

      <TermsEditor
        fieldName="termsConditions"
        title="General Terms & Conditions"
        description="Used on Purchase Orders by default."
        onReset={handleResetGeneral}
        isResetting={resetMutation.isPending}
      />

      <TermsEditor
        fieldName="poTermsConditions"
        title="Purchase Order Terms"
        description="Overrides general terms on Purchase Orders when set."
      />

      <TermsEditor
        fieldName="invoiceTermsConditions"
        title="Invoice Terms"
        description="Printed on invoices when set."
      />

      <TermsEditor
        fieldName="quotationTermsConditions"
        title="Quotation Terms"
        description="Printed on quotations when set."
      />
    </div>
  );
}
