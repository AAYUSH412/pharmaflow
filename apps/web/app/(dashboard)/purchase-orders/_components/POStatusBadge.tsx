"use client";

import { cn } from "@/lib/utils";
import type { POStatus } from "@/types/purchase-order";

export const PO_STATUS_CONFIG: Record<POStatus, { label: string; badge: string; dot: string }> = {
  DRAFT:            { label: "Draft",            badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  SENT:             { label: "Sent",             badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",        dot: "bg-[var(--color-info)]" },
  CONFIRMED:        { label: "Confirmed",        badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
  PARTIAL_DELIVERY: { label: "Partial Delivery", badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  COMPLETED:        { label: "Completed",        badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
  CANCELLED:        { label: "Cancelled",        badge: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",  dot: "bg-[var(--color-neutral)]" },
};

export function POStatusBadge({ status }: { status: POStatus }) {
  const cfg = PO_STATUS_CONFIG[status] ?? PO_STATUS_CONFIG.DRAFT;
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
      cfg.badge,
    )}>
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}
