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
import { INDIAN_STATES } from "@/lib/constants";
import type { CompanySettingsFormValues } from "@/schemas/company-settings";
import { SettingsField } from "./SettingsField";

export function FactoryAddressTab() {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<CompanySettingsFormValues>();

  return (
    <div className="space-y-5">
      <FormSection title="Factory / Manufacturing Address">
        <p className="text-small text-[var(--color-foreground-muted)] mb-4">
          Used on batch records, regulatory documents, and the production facility address in dispatch notes.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <SettingsField label="Address line 1" htmlFor="factoryAddress" error={errors.factoryAddress?.message}>
              <Input
                id="factoryAddress"
                placeholder="Plot 12, GIDC Industrial Estate"
                {...register("factoryAddress")}
              />
            </SettingsField>
          </div>

          <div className="md:col-span-2">
            <SettingsField label="Address line 2" htmlFor="factoryAddressLine2" error={errors.factoryAddressLine2?.message}>
              <Input
                id="factoryAddressLine2"
                placeholder="Near Main Gate"
                {...register("factoryAddressLine2")}
              />
            </SettingsField>
          </div>

          <SettingsField label="City" htmlFor="factoryCity" error={errors.factoryCity?.message}>
            <Input id="factoryCity" placeholder="Ahmedabad" {...register("factoryCity")} />
          </SettingsField>

          <SettingsField label="State" error={errors.factoryState?.message}>
            <Controller
              name="factoryState"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                  <SelectTrigger aria-label="Factory state">
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {INDIAN_STATES.map((s) => (
                      <SelectItem key={s} value={s} className="text-small">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SettingsField>

          <SettingsField label="Pincode" htmlFor="factoryPincode" error={errors.factoryPincode?.message}>
            <Input id="factoryPincode" placeholder="380001" maxLength={6} {...register("factoryPincode")} aria-invalid={!!errors.factoryPincode} />
          </SettingsField>

          <SettingsField label="Phone" htmlFor="factoryPhone" error={errors.factoryPhone?.message}>
            <Input id="factoryPhone" type="tel" placeholder="+91 98765 43210" {...register("factoryPhone")} />
          </SettingsField>

          <SettingsField label="Email" htmlFor="factoryEmail" error={errors.factoryEmail?.message}>
            <Input id="factoryEmail" type="email" placeholder="factory@company.com" {...register("factoryEmail")} aria-invalid={!!errors.factoryEmail} />
          </SettingsField>
        </div>
      </FormSection>
    </div>
  );
}
