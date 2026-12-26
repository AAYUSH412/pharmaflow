import { cn } from "@/lib/utils";
import type { QuotationStatus } from "@/types/quotation";

export const QUOT_STATUS_CONFIG: Record<QuotationStatus, { label: string; dot: string; badge: string }> = {
  DRAFT:    { label: "Draft",    dot: "bg-[var(--color-warning)]", badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]" },
  SENT:     { label: "Sent",     dot: "bg-[var(--color-info)]",    badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]" },
  VIEWED:   { label: "Viewed",   dot: "bg-[var(--color-info)]",    badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]" },
  ACCEPTED: { label: "Accepted", dot: "bg-[var(--color-success)]", badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]" },
  REJECTED: { label: "Rejected", dot: "bg-[var(--color-danger)]",  badge: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]" },
  EXPIRED:  { label: "Expired",  dot: "bg-[var(--color-neutral)]", badge: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]" },
};

export function QuotationStatusBadge({ status }: { status: QuotationStatus }) {
  const cfg = QUOT_STATUS_CONFIG[status] ?? QUOT_STATUS_CONFIG.DRAFT;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium", cfg.badge)}>
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", cfg.dot)} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}
