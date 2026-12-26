"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PaymentType } from "@/types/payment";

export function PaymentTypeBadge({ type }: { type: PaymentType }) {
  if (type === "RECEIPT") {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]">
        <ArrowDownLeft size={10} aria-hidden="true" />
        Receipt
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]">
      <ArrowUpRight size={10} aria-hidden="true" />
      Payment
    </span>
  );
}

export function PaymentMethodBadge({ method }: { method: string | null }) {
  if (!method) return <span className="text-caption text-[var(--color-foreground-subtle)]">—</span>;
  const labels: Record<string, string> = {
    CASH: "Cash", BANK_TRANSFER: "Bank", CHEQUE: "Cheque",
    DD: "DD", UPI: "UPI", CREDIT_CARD: "Card", OTHER: "Other",
  };
  return (
    <span className={cn(
      "inline-flex items-center rounded px-2 py-0.5 text-micro font-medium",
      "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
    )}>
      {labels[method] ?? method}
    </span>
  );
}
