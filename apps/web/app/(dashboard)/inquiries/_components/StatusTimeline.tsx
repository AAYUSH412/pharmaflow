"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { InquiryStatus } from "@/types/inquiry";
import { STATUS_CONFIG } from "./InquiryStatusBadge";

// Main flow — CLOSED_WON/CLOSED_LOST are terminal branches shown separately
const MAIN_FLOW: InquiryStatus[] = [
  "NEW", "CONTACTED", "QUOTATION_SENT", "NEGOTIATING", "CONFIRMED",
];
const TERMINAL: { status: InquiryStatus; positive: boolean }[] = [
  { status: "CLOSED_WON", positive: true },
  { status: "CLOSED_LOST", positive: false },
];

function stepIndex(status: InquiryStatus): number {
  const idx = MAIN_FLOW.indexOf(status);
  return idx >= 0 ? idx : MAIN_FLOW.length; // terminals beyond confirmed
}

export function StatusTimeline({ status }: { status: InquiryStatus }) {
  const isTerminal = status === "CLOSED_WON" || status === "CLOSED_LOST";
  const currentIdx = stepIndex(status);

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
      <div className="flex items-center gap-1 overflow-x-auto pl-2">
        {MAIN_FLOW.map((step, idx) => {
          const cfg = STATUS_CONFIG[step];
          const isPast = idx < currentIdx;
          const isCurrent = step === status;
          const isFuture = idx > currentIdx && !isTerminal;

          return (
            <div key={step} className="flex items-center gap-1">
              {/* Step pill */}
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-micro font-semibold whitespace-nowrap transition-all",
                  isCurrent && cn(cfg.badge, "ring-2 ring-offset-1", cfg.dot.replace("bg-", "ring-")),
                  isPast && "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",
                  isFuture && "bg-[var(--color-surface-muted)] text-[var(--color-foreground-subtle)]",
                )}
                aria-current={isCurrent ? "step" : undefined}
              >
                {isPast ? (
                  <Check size={11} aria-hidden="true" />
                ) : (
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      isCurrent ? cfg.dot : "bg-[var(--color-foreground-subtle)]",
                    )}
                    aria-hidden="true"
                  />
                )}
                {cfg.label}
              </div>

              {/* Connector — not after last main step */}
              {idx < MAIN_FLOW.length - 1 && (
                <div
                  className={cn(
                    "h-px w-6 shrink-0 rounded-full",
                    idx < currentIdx
                      ? "bg-[var(--color-success)]"
                      : "bg-[var(--color-border-strong)]",
                  )}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}

        {/* Fork connector */}
        <div className="ml-1 flex items-center gap-1 shrink-0">
          <div
            className={cn(
              "h-px w-6 rounded-full",
              status === "CONFIRMED" || isTerminal
                ? "bg-[var(--color-border-strong)]"
                : "bg-[var(--color-border)]",
            )}
            aria-hidden="true"
          />

          {/* Terminal states */}
          <div className="flex flex-col gap-1">
            {TERMINAL.map(({ status: termStatus, positive }) => {
              const cfg = STATUS_CONFIG[termStatus];
              const isCurrent = status === termStatus;
              return (
                <div
                  key={termStatus}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1 text-micro font-semibold whitespace-nowrap",
                    isCurrent
                      ? cn(cfg.badge, "ring-2 ring-offset-1", cfg.dot.replace("bg-", "ring-"))
                      : "bg-[var(--color-surface-muted)] text-[var(--color-foreground-subtle)]",
                  )}
                  aria-current={isCurrent ? "step" : undefined}
                >
                  {isCurrent && <Check size={11} aria-hidden="true" />}
                  {cfg.label}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
