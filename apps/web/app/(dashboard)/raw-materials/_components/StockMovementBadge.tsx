"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { isInboundMovement } from "@/types/raw-material";
import type { StockMovementType } from "@/types/raw-material";

const TYPE_LABELS: Record<StockMovementType, string> = {
  IN_PURCHASE:    "Purchase",
  IN_RETURN:      "Return",
  IN_ADJUSTMENT:  "Adj. In",
  OUT_PRODUCTION: "Production",
  OUT_SALES:      "Sales",
  OUT_DAMAGE:     "Damage",
  OUT_ADJUSTMENT: "Adj. Out",
};

export function StockMovementBadge({ type }: { type: StockMovementType }) {
  const isIn = isInboundMovement(type);
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
      isIn
        ? "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]"
        : "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]",
    )}>
      {isIn
        ? <ArrowDownLeft size={10} aria-hidden="true" />
        : <ArrowUpRight size={10} aria-hidden="true" />}
      {TYPE_LABELS[type]}
    </span>
  );
}
