"use client";

import { Label } from "@/components/ui/label";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

interface SettingsFieldProps {
  label: string;
  required?: boolean;
  tooltip?: string;
  error?: string;
  children: React.ReactNode;
  htmlFor?: string;
}

export function SettingsField({
  label,
  required,
  tooltip,
  error,
  children,
  htmlFor,
}: SettingsFieldProps) {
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
