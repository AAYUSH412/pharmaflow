"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { POStatus } from "@/types/purchase-order";

const MAIN_STEPS: POStatus[] = ["DRAFT", "SENT", "CONFIRMED", "COMPLETED"];

const STEP_LABELS: Record<string, string> = {
  DRAFT:            "Draft",
  SENT:             "Sent",
  CONFIRMED:        "Confirmed",
  PARTIAL_DELIVERY: "Partial Delivery",
  COMPLETED:        "Completed",
  CANCELLED:        "Cancelled",
};

function stepIndex(status: POStatus): number {
  if (status === "CANCELLED") return -1;
  if (status === "PARTIAL_DELIVERY") return 2.5; // between CONFIRMED(2) and COMPLETED(3)
  return MAIN_STEPS.indexOf(status);
}

export function POStatusTimeline({ status }: { status: POStatus }) {
  const currentIdx = stepIndex(status);
  const isPartial = status === "PARTIAL_DELIVERY";
  const isCancelled = status === "CANCELLED";

  return (
    <div className="flex items-center gap-0 flex-wrap gap-y-2">
      {MAIN_STEPS.map((step, idx) => {
        const thisIdx = idx;
        const isPast = thisIdx < Math.floor(currentIdx);
        const isCurrent = !isCancelled && (
          step === status || (isPartial && idx === 2)
        );

        const colorKey = isPast ? "past" : isCurrent ? "current" : "future";
        const styles = {
          past:    { ring: "ring-[var(--color-success)]",  bg: "bg-[var(--color-success-tint)]",     text: "text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
          current: { ring: "ring-[var(--color-primary)]",  bg: "bg-[var(--color-primary-tint)]",     text: "text-[var(--color-primary)]",             dot: "bg-[var(--color-primary)]" },
          future:  { ring: "ring-[var(--color-border)]",   bg: "bg-[var(--color-surface-muted)]",    text: "text-[var(--color-foreground-subtle)]",   dot: "bg-[var(--color-foreground-subtle)]" },
        }[colorKey];

        return (
          <div key={step} className="flex items-center">
            {idx > 0 && (
              <div className={cn(
                "h-px w-6 md:w-10",
                thisIdx <= Math.floor(currentIdx) && !isCancelled
                  ? "bg-[var(--color-success)]"
                  : "bg-[var(--color-border)]",
              )} />
            )}

            <div className="flex flex-col items-center gap-1">
              {/* Main step pill */}
              <div className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1 ring-1 text-micro font-medium whitespace-nowrap",
                styles.ring, styles.bg, styles.text,
              )}>
                {isPast ? (
                  <Check size={10} aria-hidden="true" />
                ) : (
                  <span className={cn("h-1.5 w-1.5 rounded-full", styles.dot)} aria-hidden="true" />
                )}
                {STEP_LABELS[step]}
              </div>

              {/* PARTIAL_DELIVERY sub-label between CONFIRMED and COMPLETED */}
              {isPartial && step === "CONFIRMED" && (
                <div className="flex items-center gap-1.5 rounded-full px-2 py-0.5 ring-1 ring-[var(--color-primary)] bg-[var(--color-primary-tint)] text-[var(--color-primary)] text-micro font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" aria-hidden="true" />
                  Partial Delivery
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* CANCELLED terminal branch */}
      {isCancelled && (
        <>
          <div className="h-px w-6 md:w-10 bg-[var(--color-danger)]" />
          <div className="flex items-center gap-1.5 rounded-full px-3 py-1 ring-1 ring-[var(--color-danger)] bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)] text-micro font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-danger)]" aria-hidden="true" />
            Cancelled
          </div>
        </>
      )}
    </div>
  );
}
