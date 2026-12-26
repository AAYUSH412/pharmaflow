"use client";

import { type InputHTMLAttributes, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

interface CurrencyInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  value?: number;
  onChange?: (value: number | undefined) => void;
}

function toIndianDisplay(num: number): string {
  return new Intl.NumberFormat("en-IN").format(num);
}

function parseRaw(raw: string): { display: string; numeric: number | undefined } {
  // Strip everything except digits and one decimal point
  const clean = raw.replace(/[^0-9.]/g, "");
  if (!clean || clean === ".") return { display: clean, numeric: undefined };

  const dotIdx = clean.indexOf(".");
  const intStr = dotIdx === -1 ? clean : clean.slice(0, dotIdx);
  const decStr = dotIdx === -1 ? undefined : clean.slice(dotIdx + 1, dotIdx + 3);

  const intNum = intStr === "" ? 0 : parseInt(intStr, 10);
  const formattedInt = isNaN(intNum) ? "" : toIndianDisplay(intNum);
  const display = formattedInt + (decStr !== undefined ? "." + decStr : "");
  const numeric = parseFloat(intStr + (decStr !== undefined ? "." + decStr : ""));
  return { display, numeric: isNaN(numeric) ? undefined : numeric };
}

export function CurrencyInput({
  value,
  onChange,
  placeholder = "0",
  disabled,
  className,
  ...props
}: CurrencyInputProps) {
  const [display, setDisplay] = useState(() =>
    value != null && value !== 0 ? toIndianDisplay(value) : "",
  );
  const isFocused = useRef(false);

  // Sync from parent when not focused (form reset, external updates)
  useEffect(() => {
    if (isFocused.current) return;
    if (value == null || value === 0) {
      setDisplay("");
    } else {
      setDisplay(toIndianDisplay(value));
    }
  }, [value]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { display: d, numeric } = parseRaw(e.target.value);
    setDisplay(d);
    onChange?.(numeric);
  }

  function handleBlur() {
    isFocused.current = false;
    // Re-format on blur (cleans trailing dots etc.)
    if (value != null && !isNaN(value)) {
      setDisplay(toIndianDisplay(value));
    } else {
      setDisplay("");
    }
  }

  return (
    <div className="relative">
      <span
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-small text-[var(--color-foreground-muted)]"
        aria-hidden="true"
      >
        ₹
      </span>
      <Input
        {...props}
        type="text"
        inputMode="decimal"
        value={display}
        placeholder={placeholder}
        disabled={disabled}
        onChange={handleChange}
        onFocus={() => { isFocused.current = true; }}
        onBlur={handleBlur}
        className={cn("pl-7", className)}
      />
    </div>
  );
}
