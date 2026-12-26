import { cn } from "@/lib/utils";
import type { DocumentType } from "@/types/document";
import { DOCUMENT_TYPE_LABELS } from "@/types/document";

const TYPE_COLORS: Record<DocumentType, string> = {
  SUPPLIER:       "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",
  CUSTOMER:       "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",
  COA:            "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",
  TEST_REPORT:    "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",
  CERTIFICATE:    "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",
  QUOTATION:      "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",
  PURCHASE_ORDER: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",
  INVOICE:        "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",
  PACKING_SLIP:   "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
  MSDS:           "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]",
  OTHER:          "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
};

export function DocumentTypeBadge({ type }: { type: DocumentType }) {
  return (
    <span className={cn(
      "inline-flex items-center rounded px-2 py-0.5 text-micro font-medium",
      TYPE_COLORS[type] ?? TYPE_COLORS.OTHER,
    )}>
      {DOCUMENT_TYPE_LABELS[type] ?? type}
    </span>
  );
}
