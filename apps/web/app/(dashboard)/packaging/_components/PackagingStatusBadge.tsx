import { cn } from "@/lib/utils";
import type { PackagingStatus } from "@/types/packaging";

export const PACKAGING_STATUS_CONFIG: Record<PackagingStatus, { label: string; badge: string; dot: string }> = {
  DRAFT:             { label: "Draft",              badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  ARTWORK_SUBMITTED: { label: "Artwork Submitted",  badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",        dot: "bg-[var(--color-info)]" },
  UNDER_REVIEW:      { label: "Under Review",       badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  APPROVED:          { label: "Approved",           badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
  REJECTED:          { label: "Rejected",           badge: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]",    dot: "bg-[var(--color-danger)]" },
  FINAL_APPROVED:    { label: "Final Approved",     badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
};

export function PackagingStatusBadge({ status }: { status: PackagingStatus }) {
  const cfg = PACKAGING_STATUS_CONFIG[status] ?? PACKAGING_STATUS_CONFIG.DRAFT;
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
