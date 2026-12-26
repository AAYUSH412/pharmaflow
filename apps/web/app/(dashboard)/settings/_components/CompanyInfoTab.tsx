"use client";

import { useRef, useState } from "react";
import { useFormContext, Controller } from "react-hook-form";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import Image from "next/image";
import { FormSection } from "@/components/shared/FormSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INDIAN_STATES } from "@/lib/constants";
import { useUploadLogo } from "@/lib/queries/company-settings";
import { cn } from "@/lib/utils";
import type { CompanySettingsFormValues } from "@/schemas/company-settings";
import { SettingsField } from "./SettingsField";

export function CompanyInfoTab({ currentLogoUrl }: { currentLogoUrl: string | null }) {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<CompanySettingsFormValues>();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentLogoUrl);
  const uploadMutation = useUploadLogo();

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Optimistic preview
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    await uploadMutation.mutateAsync(file);
  }

  return (
    <div className="space-y-5">
      {/* Logo */}
      <FormSection title="Company Logo">
        <div className="flex items-start gap-6">
          <div
            className={cn(
              "flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-muted)] overflow-hidden",
            )}
          >
            {previewUrl ? (
              <Image
                src={previewUrl}
                alt="Company logo"
                width={96}
                height={96}
                className="h-full w-full object-contain p-2"
                unoptimized
              />
            ) : (
              <ImagePlus size={28} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-2">
            <p className="text-small text-[var(--color-foreground-muted)]">
              PNG, JPG, or GIF — max 5 MB. Appears on invoices, quotations, and purchase orders.
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadMutation.isPending}
              >
                {uploadMutation.isPending ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <ImagePlus size={13} />
                )}
                {previewUrl ? "Replace Logo" : "Upload Logo"}
              </Button>

              {previewUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-[var(--color-danger)] hover:text-[var(--color-danger)]"
                  onClick={() => {
                    setPreviewUrl(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  <Trash2 size={13} />
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/gif"
              className="hidden"
              onChange={handleLogoChange}
            />
          </div>
        </div>
      </FormSection>

      {/* Identity */}
      <FormSection title="Company Identity">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SettingsField label="Company name" required htmlFor="name" error={errors.name?.message}>
            <Input id="name" placeholder="Acme Labs" {...register("name")} aria-invalid={!!errors.name} />
          </SettingsField>

          <SettingsField label="Legal name" required htmlFor="legalName" error={errors.legalName?.message}>
            <Input id="legalName" placeholder="Acme Labs Private Limited" {...register("legalName")} aria-invalid={!!errors.legalName} />
          </SettingsField>

          <SettingsField label="Tagline" htmlFor="tagline" error={errors.tagline?.message}>
            <Input id="tagline" placeholder="Quality you can trust" {...register("tagline")} />
          </SettingsField>

          <SettingsField label="Working hours" htmlFor="workingHours" error={errors.workingHours?.message}>
            <Input id="workingHours" placeholder="Mon–Sat: 10:00 AM – 6:00 PM" {...register("workingHours")} />
          </SettingsField>
        </div>
      </FormSection>

      {/* Contact */}
      <FormSection title="Contact Details">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SettingsField label="Phone" required htmlFor="phone" error={errors.phone?.message}>
            <Input id="phone" type="tel" placeholder="97143 03628" {...register("phone")} aria-invalid={!!errors.phone} />
          </SettingsField>

          <SettingsField label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" placeholder="contact@company.com" {...register("email")} aria-invalid={!!errors.email} />
          </SettingsField>

          <SettingsField label="Website" htmlFor="website" error={errors.website?.message}>
            <Input id="website" type="url" placeholder="https://company.com" {...register("website")} />
          </SettingsField>
        </div>
      </FormSection>

      {/* Registered Address */}
      <FormSection title="Registered Address">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <SettingsField label="Address line 1" required htmlFor="address" error={errors.address?.message}>
              <Input id="address" placeholder="Plot 12, GIDC Industrial Estate" {...register("address")} aria-invalid={!!errors.address} />
            </SettingsField>
          </div>

          <div className="md:col-span-2">
            <SettingsField label="Address line 2" htmlFor="addressLine2" error={errors.addressLine2?.message}>
              <Input id="addressLine2" placeholder="Phase 2, Vatva" {...register("addressLine2")} />
            </SettingsField>
          </div>

          <SettingsField label="City" required htmlFor="city" error={errors.city?.message}>
            <Input id="city" placeholder="Ahmedabad" {...register("city")} aria-invalid={!!errors.city} />
          </SettingsField>

          <SettingsField label="State" required error={errors.state?.message}>
            <Controller
              name="state"
              control={control}
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger aria-label="State" aria-invalid={!!errors.state}>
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

          <SettingsField label="Pincode" required htmlFor="pincode" error={errors.pincode?.message}>
            <Input id="pincode" placeholder="380001" maxLength={6} {...register("pincode")} aria-invalid={!!errors.pincode} />
          </SettingsField>
        </div>
      </FormSection>
    </div>
  );
}
