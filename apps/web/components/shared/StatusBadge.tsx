import { cn } from "@/lib/utils";
import {
  INVOICE_STATUS,
  QUOTATION_STATUS,
  PO_STATUS,
  BATCH_STATUS,
  PACKAGING_STATUS,
  INQUIRY_STATUS,
  PAYMENT_STATUS,
  EQUIPMENT_STATUS,
  FORMULATION_STATUS,
  type StatusVariant,
} from "@/lib/status-config";

export type StatusEntity =
  | "invoice"
  | "quotation"
  | "po"
  | "batch"
  | "packaging"
  | "inquiry"
  | "payment"
  | "equipment"
  | "formulation";

const ENTITY_MAP: Record<StatusEntity, Record<string, { label: string; variant: StatusVariant }>> = {
  invoice: INVOICE_STATUS,
  quotation: QUOTATION_STATUS,
  po: PO_STATUS,
  batch: BATCH_STATUS,
  packaging: PACKAGING_STATUS,
  inquiry: INQUIRY_STATUS,
  payment: PAYMENT_STATUS,
  equipment: EQUIPMENT_STATUS,
  formulation: FORMULATION_STATUS,
};

const VARIANT_CLASSES: Record<StatusVariant, string> = {
  success: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",
  warning: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",
  danger:  "bg-[var(--color-danger-tint)]  text-[var(--color-danger-foreground)]",
  info:    "bg-[var(--color-info-tint)]    text-[var(--color-info-foreground)]",
  neutral: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
};

const DOT_CLASSES: Record<StatusVariant, string> = {
  success: "bg-[var(--color-success)]",
  warning: "bg-[var(--color-warning)]",
  danger:  "bg-[var(--color-danger)]",
  info:    "bg-[var(--color-info)]",
  neutral: "bg-[var(--color-neutral)]",
};

interface StatusBadgeProps {
  status: string;
  entity: StatusEntity;
  className?: string;
}

export function StatusBadge({ status, entity, className }: StatusBadgeProps) {
  const config = ENTITY_MAP[entity]?.[status];
  const label   = config?.label   ?? status;
  const variant = config?.variant ?? "neutral";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-micro font-light whitespace-nowrap",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", DOT_CLASSES[variant])} aria-hidden="true" />
      {label}
    </span>
  );
}
