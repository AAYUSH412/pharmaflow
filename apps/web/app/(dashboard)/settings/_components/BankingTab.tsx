"use client";

import { useFormContext, Controller } from "react-hook-form";
import { FormSection } from "@/components/shared/FormSection";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CompanySettingsFormValues } from "@/schemas/company-settings";
import { SettingsField } from "./SettingsField";

const ACCOUNT_TYPES = ["SAVINGS", "CURRENT", "OVERDRAFT"] as const;

export function BankingTab() {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<CompanySettingsFormValues>();

  return (
    <div className="space-y-5">
      <FormSection title="Bank Account Details">
        <p className="text-small text-[var(--color-foreground-muted)] mb-4">
          Printed on invoices and purchase orders for payment instructions.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SettingsField label="Bank name" htmlFor="bankName" error={errors.bankName?.message}>
            <Input id="bankName" placeholder="State Bank of India" {...register("bankName")} />
          </SettingsField>

          <SettingsField label="Branch" htmlFor="bankBranch" error={errors.bankBranch?.message}>
            <Input id="bankBranch" placeholder="Main Branch" {...register("bankBranch")} />
          </SettingsField>

          <SettingsField label="Account holder name" htmlFor="bankAccountName" error={errors.bankAccountName?.message}>
            <Input id="bankAccountName" placeholder="ACME LABS PRIVATE LIMITED" {...register("bankAccountName")} />
          </SettingsField>

          <SettingsField label="Account number" htmlFor="bankAccount" error={errors.bankAccount?.message}>
            <Input
              id="bankAccount"
              placeholder="00000000000000"
              {...register("bankAccount")}
              className="font-mono tracking-wider"
            />
          </SettingsField>

          <SettingsField label="Account type" error={errors.bankAccountType?.message}>
            <Controller
              name="bankAccountType"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || "")}>
                  <SelectTrigger aria-label="Account type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map((t) => (
                      <SelectItem key={t} value={t} className="text-small">{t.charAt(0) + t.slice(1).toLowerCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SettingsField>

          <SettingsField
            label="IFSC code"
            htmlFor="bankIfsc"
            error={errors.bankIfsc?.message}
            tooltip="11-character Indian Financial System Code"
          >
            <Input
              id="bankIfsc"
              placeholder="SBIN0001234"
              maxLength={11}
              {...register("bankIfsc")}
              className="font-mono tracking-widest uppercase"
              onChange={(e) => {
                e.target.value = e.target.value.toUpperCase();
                register("bankIfsc").onChange(e);
              }}
              aria-invalid={!!errors.bankIfsc}
            />
          </SettingsField>
        </div>
      </FormSection>

      <FormSection title="UPI" collapsible defaultOpen={false}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SettingsField label="UPI ID" htmlFor="upiId" error={errors.upiId?.message} tooltip="Used on invoices for instant payment">
            <Input id="upiId" placeholder="company@bank" {...register("upiId")} />
          </SettingsField>
        </div>
      </FormSection>
    </div>
  );
}
