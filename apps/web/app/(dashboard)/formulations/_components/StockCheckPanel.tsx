"use client";

import { useState, useCallback } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormulationStockCheck } from "@/lib/queries/formulations";
import { cn } from "@/lib/utils";

interface StockCheckPanelProps {
  formulationId: string;
  totalWeight: number | null;
  minBatchSize: number | null;
  maxBatchSize: number | null;
}

export function StockCheckPanel({
  formulationId,
  totalWeight,
  minBatchSize,
  maxBatchSize,
}: StockCheckPanelProps) {
  const defaultTarget = minBatchSize ?? 1000;
  const [targetQty, setTargetQty] = useState<string>(String(defaultTarget));

  const targetBatchSize = targetQty && Number(targetQty) > 0 ? Number(targetQty) : undefined;

  const { data, isLoading, refetch } = useFormulationStockCheck(
    formulationId,
    targetBatchSize,
    true,
  );

  const handleTargetChange = useCallback(
    (value: string) => {
      setTargetQty(value);
      // refetch will happen automatically via queryKey change when targetBatchSize updates
    },
    [],
  );

  // Show a "max producible" summary line based on backend-calculated global max
  const globalMax = data?.maxProducible ?? 0;

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
      {/* Header */}
      <div className="px-5 py-3 flex items-center justify-between">
        <div>
          <p className="text-small font-semibold text-[var(--color-foreground)]">Stock Check</p>
          <p className="text-caption text-[var(--color-foreground-subtle)]">
            Checks current raw material stock against formulation requirements
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => refetch()}
          disabled={isLoading}
        >
          <RefreshCw size={13} className={cn(isLoading && "animate-spin")} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {/* Target batch size input */}
      {totalWeight && (
        <div className="px-5 py-3 flex items-center gap-3 bg-[var(--color-surface-muted)]">
          <Label htmlFor="targetQty" className="text-small font-medium shrink-0">
            Target batch size
          </Label>
          <Input
            id="targetQty"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder={`e.g. ${defaultTarget.toLocaleString()}`}
            value={targetQty}
            onChange={(e) => handleTargetChange(e.target.value)}
            className="h-8 w-48 font-mono text-small"
          />
          {maxBatchSize && (
            <span className="text-caption text-[var(--color-foreground-subtle)]">
              Max: {maxBatchSize.toLocaleString()} units
            </span>
          )}
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="px-5 py-6 flex items-center gap-2 justify-center text-small text-[var(--color-foreground-subtle)]">
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          Checking stock…
        </div>
      )}

      {/* Result */}
      {!isLoading && data && (
        <>
          {/* Overall status */}
          <div className={cn(
            "px-5 py-4 flex items-center gap-3",
            data.canProduce
              ? "bg-[var(--color-success-tint)]"
              : "bg-[var(--color-danger-tint)]",
          )}>
            {data.canProduce ? (
              <CheckCircle2 size={18} className="shrink-0 text-[var(--color-success-foreground)]" aria-hidden="true" />
            ) : (
              <AlertTriangle size={18} className="shrink-0 text-[var(--color-danger-foreground)]" aria-hidden="true" />
            )}
            <div>
              <p className={cn(
                "text-small font-semibold",
                data.canProduce ? "text-[var(--color-success-foreground)]" : "text-[var(--color-danger-foreground)]",
              )}>
                {data.canProduce
                  ? "Sufficient stock — production can proceed"
                  : "Insufficient stock — one or more ingredients are short"}
              </p>
              {targetBatchSize && targetBatchSize > 0 && (
                <p className={cn(
                  "text-caption",
                  data.canProduce ? "text-[var(--color-success-foreground)]" : "text-[var(--color-danger-foreground)]",
                )}>
                  For {targetBatchSize.toLocaleString()} units
                </p>
              )}
              {!data.canProduce && globalMax > 0 && (
                <p className="text-caption text-[var(--color-danger-foreground)]">
                  Max producible with current stock: <strong>{globalMax.toLocaleString()} units</strong>
                </p>
              )}
            </div>
          </div>

          {/* Per-ingredient table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                  {["Ingredient", "Required", "Available", "Status"].map((h, i) => (
                    <th key={h} className={cn(
                      "px-5 py-2.5 text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]",
                      i > 0 ? "text-right" : "text-left",
                    )}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {data.ingredients.map((ing) => (
                  <tr
                    key={ing.rawMaterialId}
                    className={cn(
                      "hover:bg-[var(--color-surface-muted)] transition-colors",
                      !ing.canUse && "bg-[var(--color-danger-tint)]/30",
                    )}
                  >
                    <td className="px-5 py-3">
                      <p className="text-small font-medium">{ing.rawMaterialName}</p>
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-small">
                      {ing.requiredQuantity.toFixed(2)} {ing.unit}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-small">
                      <span className={cn(
                        ing.canUse
                          ? "text-[var(--color-success-foreground)]"
                          : "text-[var(--color-danger-foreground)]",
                      )}>
                        {ing.availableQuantity} {ing.unit}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {ing.canUse ? (
                        <span className="inline-flex items-center gap-1 text-caption font-medium text-[var(--color-success-foreground)]">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          OK
                        </span>
                      ) : (
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="inline-flex items-center gap-1 text-caption font-medium text-[var(--color-danger-foreground)]">
                            <AlertTriangle size={12} aria-hidden="true" />
                            Short
                          </span>
                          <span className="text-caption text-[var(--color-danger-foreground)]">
                            Need {(ing.requiredQuantity - ing.availableQuantity).toFixed(2)} more
                          </span>
                          <span className="text-caption text-[var(--color-foreground-subtle)]">
                            Can produce {ing.maxProducible.toLocaleString()} units with current stock
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
