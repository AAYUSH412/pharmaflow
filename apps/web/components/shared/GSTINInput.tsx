"use client";

import { type InputHTMLAttributes, forwardRef } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

// Format: 22AAAAA0000A1Z5
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

interface GSTINInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  value?: string;
  onChange?: (value: string) => void;
  showValidation?: boolean;
}

export const GSTINInput = forwardRef<HTMLInputElement, GSTINInputProps>(
  ({ value = "", onChange, showValidation = true, className, disabled, ...props }, ref) => {
    const trimmed = value.trim();
    const isValid = GSTIN_REGEX.test(trimmed);
    const showIcon = showValidation && trimmed.length > 0;

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
      const upper = e.target.value.toUpperCase().replace(/\s/g, "").slice(0, 15);
      onChange?.(upper);
    }

    return (
      <div className="relative">
        <Input
          {...props}
          ref={ref}
          value={value}
          onChange={handleChange}
          disabled={disabled}
          maxLength={15}
          placeholder="22AAAAA0000A1Z5"
          spellCheck={false}
          autoCapitalize="characters"
          className={cn(
            "font-mono tracking-widest pr-9",
            showIcon && !isValid && "border-[var(--color-danger)] focus-visible:ring-[var(--color-danger)]",
            showIcon && isValid && "border-[var(--color-success)] focus-visible:ring-[var(--color-success)]",
            className,
          )}
        />

        {showIcon && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
            {isValid ? (
              <CheckCircle2
                size={15}
                className="text-[var(--color-success)]"
                aria-label="Valid GSTIN"
              />
            ) : (
              <XCircle
                size={15}
                className="text-[var(--color-danger)]"
                aria-label="Invalid GSTIN format"
              />
            )}
          </span>
        )}
      </div>
    );
  },
);
GSTINInput.displayName = "GSTINInput";

export { GSTIN_REGEX };
