"use client";

import { cn } from "@/lib/utils";
import { stockStatus, stockPct } from "@/types/raw-material";
import type { RawMaterial } from "@/types/raw-material";

interface StockBarProps {
  material: Pick<RawMaterial, "currentStock" | "minStockLevel" | "maxStockLevel" | "unit">;
  showLabel?: boolean;
  compact?: boolean;
}

export function StockBar({ material, showLabel = true, compact = false }: StockBarProps) {
  const status = stockStatus(material);
  const pct = stockPct(material);

  const barColor = {
    low:  "bg-[var(--color-danger)]",
    ok:   "bg-[var(--color-success)]",
    high: "bg-[var(--color-primary)]",
  }[status];

  const textColor = {
    low:  "text-[var(--color-danger)]",
    ok:   "text-[var(--color-success-foreground)]",
    high: "text-[var(--color-primary)]",
  }[status];

  return (
    <div className={cn("space-y-1", compact && "space-y-0.5")}>
      {/* Bar */}
      <div className="h-1.5 w-full rounded-full bg-[var(--color-surface-muted)] overflow-hidden">
        {pct !== null ? (
          <div
            className={cn("h-full rounded-full transition-all", barColor)}
            style={{ width: `${Math.max(pct, 2)}%` }}
          />
        ) : (
          /* No maxStock set — show filled bar at current/min ratio or solid */
          <div
            className={cn("h-full rounded-full", barColor)}
            style={{
              width: material.minStockLevel
                ? `${Math.min((material.currentStock / material.minStockLevel) * 60, 100)}%`
                : "100%",
            }}
          />
        )}
      </div>

      {/* Labels */}
      {showLabel && (
        <div className="flex items-center justify-between">
          <span className={cn("font-mono text-caption font-medium", textColor)}>
            {material.currentStock} {material.unit}
          </span>
          {material.maxStockLevel ? (
            <span className="text-caption text-[var(--color-foreground-subtle)]">
              max {material.maxStockLevel} {material.unit}
            </span>
          ) : material.minStockLevel ? (
            <span className={cn("text-caption", status === "low" ? textColor : "text-[var(--color-foreground-subtle)]")}>
              min {material.minStockLevel} {material.unit}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function StockStatusBadge({ material }: { material: Pick<RawMaterial, "currentStock" | "minStockLevel" | "maxStockLevel"> }) {
  const status = stockStatus(material);
  if (status === "ok") return null;

  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
      status === "low"
        ? "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]"
        : "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",
    )}>
      <span className={cn(
        "h-1.5 w-1.5 rounded-full",
        status === "low" ? "bg-[var(--color-danger)]" : "bg-[var(--color-info)]",
      )} aria-hidden="true" />
      {status === "low" ? "Low stock" : "High stock"}
    </span>
  );
}
