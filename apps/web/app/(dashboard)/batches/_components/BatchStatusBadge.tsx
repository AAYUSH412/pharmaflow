"use client";

import { cn } from "@/lib/utils";
import type { BatchStatus, QCStatus } from "@/types/batch";

export const BATCH_STATUS_CONFIG: Record<BatchStatus, { label: string; badge: string; dot: string }> = {
  PLANNED:     { label: "Planned",       badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",        dot: "bg-[var(--color-info)]" },
  IN_PROGRESS: { label: "In Progress",   badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  QC_PENDING:  { label: "QC Pending",    badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  QC_APPROVED: { label: "QC Approved",   badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
  COMPLETED:   { label: "Completed",     badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
  REJECTED:    { label: "Rejected",      badge: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]",    dot: "bg-[var(--color-danger)]" },
  CANCELLED:   { label: "Cancelled",     badge: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",  dot: "bg-[var(--color-neutral)]" },
};

export const QC_STATUS_CONFIG: Record<QCStatus, { label: string; badge: string; dot: string }> = {
  PENDING:     { label: "QC Pending",    badge: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",  dot: "bg-[var(--color-neutral)]" },
  IN_PROGRESS: { label: "QC In Progress",badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  PASSED:      { label: "QC Passed",     badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
  FAILED:      { label: "QC Failed",     badge: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]",    dot: "bg-[var(--color-danger)]" },
};

export function BatchStatusBadge({ status }: { status: BatchStatus }) {
  const cfg = BATCH_STATUS_CONFIG[status] ?? BATCH_STATUS_CONFIG.PLANNED;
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

export function QCStatusBadge({ status }: { status: QCStatus }) {
  const cfg = QC_STATUS_CONFIG[status] ?? QC_STATUS_CONFIG.PENDING;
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
