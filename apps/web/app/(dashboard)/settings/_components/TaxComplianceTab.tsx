"use client";

import { useFormContext, Controller } from "react-hook-form";
import { FormSection } from "@/components/shared/FormSection";
import { GSTINInput } from "@/components/shared/GSTINInput";
import { Input } from "@/components/ui/input";
import type { CompanySettingsFormValues } from "@/schemas/company-settings";
import { SettingsField } from "./SettingsField";

export function TaxComplianceTab() {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<CompanySettingsFormValues>();

  return (
    <div className="space-y-5">
      <FormSection title="GST Details">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SettingsField
            label="GSTIN"
            htmlFor="gstin"
            error={errors.gstin?.message}
            tooltip="15-character GST Identification Number used on all tax invoices"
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
          </SettingsField>

          <SettingsField
            label="State code"
            required
            htmlFor="stateCode"
            error={errors.stateCode?.message}
            tooltip="2-digit GST state code — used to determine CGST/SGST vs IGST"
          >
            <Input
              id="stateCode"
              placeholder="24"
              maxLength={2}
              {...register("stateCode")}
              className="font-mono"
              aria-invalid={!!errors.stateCode}
            />
          </SettingsField>
        </div>
      </FormSection>

      <FormSection title="Regulatory Numbers">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SettingsField
            label="FSSAI licence number"
            htmlFor="fssaiNo"
            error={errors.fssaiNo?.message}
            tooltip="Food Safety and Standards Authority of India — required for nutraceuticals"
          >
            <Input
              id="fssaiNo"
              placeholder="12345678901234"
              {...register("fssaiNo")}
              className="font-mono tracking-wider"
            />
          </SettingsField>

          <SettingsField
            label="PAN"
            htmlFor="pan"
            error={errors.pan?.message}
            tooltip="Permanent Account Number — 10 characters"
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
          </SettingsField>

          <SettingsField
            label="TAN"
            htmlFor="tan"
            error={errors.tan?.message}
            tooltip="Tax Deduction Account Number — 10 characters"
          >
            <Input
              id="tan"
              placeholder="SRTM00027F"
              maxLength={10}
              {...register("tan")}
              className="font-mono tracking-widest uppercase"
              onChange={(e) => {
                e.target.value = e.target.value.toUpperCase();
                register("tan").onChange(e);
              }}
            />
          </SettingsField>
        </div>
      </FormSection>
    </div>
  );
}
