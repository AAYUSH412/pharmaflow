"use client";

import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { DayPicker, type DateRange } from "react-day-picker";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface DateRangePickerProps {
  from?: Date;
  to?: Date;
  onChange: (range: { from?: Date; to?: Date }) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  align?: "start" | "center" | "end";
}

const DDP_CLASSNAMES = {
  root: "p-3 select-none",
  months: "flex gap-4",
  month: "space-y-3",
  month_caption: "flex items-center justify-between px-1 py-1",
  caption_label: "text-small font-semibold text-[var(--color-foreground)]",
  nav: "flex items-center gap-1",
  button_previous:
    "h-7 w-7 rounded-md flex items-center justify-center text-[var(--color-foreground-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-foreground)] transition-colors duration-75",
  button_next:
    "h-7 w-7 rounded-md flex items-center justify-center text-[var(--color-foreground-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-foreground)] transition-colors duration-75",
  month_grid: "w-full border-collapse",
  weekdays: "",
  weekday:
    "w-9 pb-1 text-caption font-medium text-[var(--color-foreground-subtle)] text-center",
  week: "",
  day: "p-0",
  day_button:
    "h-9 w-9 rounded-md text-small font-normal text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors duration-75 aria-selected:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]",
  selected:
    "[&>button]:bg-[var(--color-primary)] [&>button]:text-white [&>button]:hover:bg-[var(--color-primary-hover)] [&>button]:rounded-md",
  today:
    "[&>button]:font-semibold [&>button]:text-[var(--color-primary)] [&:not(.selected)>button]:bg-[var(--color-primary-tint)]",
  outside: "[&>button]:text-[var(--color-foreground-subtle)] [&>button]:opacity-50",
  disabled: "[&>button]:opacity-30 [&>button]:pointer-events-none",
  range_start:
    "[&>button]:bg-[var(--color-primary)] [&>button]:text-white [&>button]:rounded-r-none",
  range_end:
    "[&>button]:bg-[var(--color-primary)] [&>button]:text-white [&>button]:rounded-l-none",
  range_middle:
    "[&>button]:bg-[var(--color-primary-tint)] [&>button]:text-[var(--color-primary)] [&>button]:rounded-none [&>button]:hover:bg-[var(--color-primary-tint)]",
  hidden: "invisible",
};

export function DateRangePicker({
  from,
  to,
  onChange,
  placeholder = "Select date range",
  disabled = false,
  className,
  align = "start",
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);

  const range: DateRange | undefined =
    from || to ? { from, to } : undefined;

  function handleSelect(r: DateRange | undefined) {
    onChange({ from: r?.from, to: r?.to });
    if (r?.from && r?.to) setOpen(false);
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    onChange({ from: undefined, to: undefined });
  }

  const label =
    from && to
      ? `${format(from, "dd MMM yyyy")} – ${format(to, "dd MMM yyyy")}`
      : from
        ? `${format(from, "dd MMM yyyy")} – …`
        : null;

  return (
    <Popover open={open} onOpenChange={disabled ? undefined : setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={cn(
            "h-9 justify-start gap-2 font-normal",
            !label && "text-[var(--color-foreground-subtle)]",
            className,
          )}
        >
          <CalendarDays size={14} aria-hidden="true" />
          <span className="flex-1 text-left text-small">
            {label ?? placeholder}
          </span>
          {label && (
            <span
              role="button"
              aria-label="Clear date range"
              onClick={handleClear}
              className="ml-1 rounded hover:text-[var(--color-foreground)]"
            >
              <X size={12} />
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        className="w-auto p-0 shadow-[var(--shadow-md)]"
        sideOffset={6}
      >
        <DayPicker
          mode="range"
          selected={range}
          onSelect={handleSelect}
          numberOfMonths={2}
          classNames={DDP_CLASSNAMES}
          components={{
            Chevron: ({ orientation }) =>
              orientation === "left" ? (
                <ChevronLeft size={14} />
              ) : (
                <ChevronRight size={14} />
              ),
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
