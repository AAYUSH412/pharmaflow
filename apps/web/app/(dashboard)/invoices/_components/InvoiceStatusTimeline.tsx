"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/types/invoice";

const MAIN_STEPS: InvoiceStatus[] = ["DRAFT", "FINALIZED"];

const STEP_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: "Draft",
  FINALIZED: "Finalized",
  CANCELLED: "Cancelled",
};

const STEP_COLORS: Record<string, { ring: string; bg: string; text: string; dot: string }> = {
  past:      { ring: "ring-[var(--color-success)]",   bg: "bg-[var(--color-success)]",           text: "text-[var(--color-success-foreground)]", dot: "" },
  current:   { ring: "ring-[var(--color-primary)]",   bg: "bg-[var(--color-primary-tint)]",      text: "text-[var(--color-primary)]",            dot: "" },
  future:    { ring: "ring-[var(--color-border)]",     bg: "bg-[var(--color-surface-muted)]",    text: "text-[var(--color-foreground-subtle)]",   dot: "" },
  cancelled: { ring: "ring-[var(--color-neutral)]",   bg: "bg-[var(--color-neutral-tint)]",      text: "text-[var(--color-neutral-foreground)]", dot: "" },
};

interface InvoiceStatusTimelineProps {
  status: InvoiceStatus;
}

export function InvoiceStatusTimeline({ status }: InvoiceStatusTimelineProps) {
  const currentIdx = MAIN_STEPS.indexOf(status === "CANCELLED" ? "FINALIZED" : status);

  return (
    <div className="flex items-center gap-0">
      {MAIN_STEPS.map((step, idx) => {
        const isPast = idx < currentIdx;
        const isCurrent = idx === currentIdx && status !== "CANCELLED";
        const colorKey = isPast ? "past" : isCurrent ? "current" : "future";
        const colors = STEP_COLORS[colorKey];

        return (
          <div key={step} className="flex items-center">
            {/* Connector */}
            {idx > 0 && (
              <div className={cn(
                "h-px w-8 md:w-12",
                idx <= currentIdx ? "bg-[var(--color-success)]" : "bg-[var(--color-border)]",
              )} />
            )}

            {/* Step pill */}
            <div className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1 ring-1 text-micro font-medium",
              colors.ring, colors.bg, colors.text,
            )}>
              {isPast ? (
                <Check size={10} aria-hidden="true" />
              ) : (
                <span className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  isCurrent ? "bg-[var(--color-primary)]" : "bg-[var(--color-foreground-subtle)]",
                )} aria-hidden="true" />
              )}
              {STEP_LABELS[step]}
            </div>
          </div>
        );
      })}

      {/* CANCELLED terminal branch */}
      {status === "CANCELLED" && (
        <>
          <div className="h-px w-8 md:w-12 bg-[var(--color-neutral)]" />
          <div className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1 ring-1 text-micro font-medium",
            STEP_COLORS.cancelled.ring, STEP_COLORS.cancelled.bg, STEP_COLORS.cancelled.text,
          )}>
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-neutral)]" aria-hidden="true" />
            Cancelled
          </div>
        </>
      )}
    </div>
  );
}
