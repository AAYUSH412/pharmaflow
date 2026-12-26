"use client";

import { cn } from "@/lib/utils";
import type { FormulationStatus } from "@/types/formulation";

export const FORM_STATUS_CONFIG: Record<FormulationStatus, { label: string; badge: string; dot: string }> = {
  DRAFT:    { label: "Draft",    badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  APPROVED: { label: "Approved", badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
  RETIRED:  { label: "Retired",  badge: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",  dot: "bg-[var(--color-neutral)]" },
};

export function FormulationStatusBadge({ status }: { status: FormulationStatus }) {
  const cfg = FORM_STATUS_CONFIG[status] ?? FORM_STATUS_CONFIG.DRAFT;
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
