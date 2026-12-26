import { cn } from "@/lib/utils";
import type { InquiryStatus } from "@/types/inquiry";

export const STATUS_CONFIG: Record<InquiryStatus, { label: string; dot: string; badge: string }> = {
  NEW:            { label: "New",            dot: "bg-[var(--color-info)]",    badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]" },
  CONTACTED:      { label: "Contacted",      dot: "bg-[var(--color-info)]",    badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]" },
  QUOTATION_SENT: { label: "Quoted",         dot: "bg-[var(--color-info)]",    badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]" },
  NEGOTIATING:    { label: "Negotiating",    dot: "bg-[var(--color-warning)]", badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]" },
  CONFIRMED:      { label: "Confirmed",      dot: "bg-[var(--color-success)]", badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]" },
  CLOSED_WON:     { label: "Closed Won",     dot: "bg-[var(--color-success)]", badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]" },
  CLOSED_LOST:    { label: "Closed Lost",    dot: "bg-[var(--color-danger)]",  badge: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]" },
};

export function InquiryStatusBadge({ status }: { status: InquiryStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.NEW;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium", cfg.badge)}>
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", cfg.dot)} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}
