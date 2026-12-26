"use client";

import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/types/invoice";

export const INV_STATUS_CONFIG: Record<InvoiceStatus, { label: string; badge: string; dot: string }> = {
  DRAFT:     { label: "Draft",     badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  FINALIZED: { label: "Finalized", badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",        dot: "bg-[var(--color-info)]" },
  CANCELLED: { label: "Cancelled", badge: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",  dot: "bg-[var(--color-neutral)]" },
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const cfg = INV_STATUS_CONFIG[status] ?? INV_STATUS_CONFIG.DRAFT;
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
