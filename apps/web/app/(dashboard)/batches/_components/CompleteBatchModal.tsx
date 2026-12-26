"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCompleteBatch } from "@/lib/queries/batches";
import type { BatchRecord } from "@/types/batch";

interface CompleteBatchModalProps {
  open: boolean;
  onClose: () => void;
  batch: BatchRecord;
}

export function CompleteBatchModal({ open, onClose, batch }: CompleteBatchModalProps) {
  const mutation = useCompleteBatch(batch.id);

  // Use formulation ingredients with current stock for preview
  const ingredients = batch.formulation.ingredients ?? [];
  const totalWeight = batch.formulation.totalWeight ?? 0;

  async function handleComplete() {
    await mutation.mutateAsync();
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Complete Batch</DialogTitle>
        </DialogHeader>

        {/* Batch summary */}
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3 space-y-1">
          <p className="text-small font-medium">{batch.batchNumber}</p>
          <p className="text-caption text-[var(--color-foreground-muted)]">{batch.formulation.name}</p>
          <p className="text-caption text-[var(--color-foreground-subtle)]">
            Planned: {batch.plannedQty.toLocaleString()} units
            {batch.actualQty != null ? ` · Actual: ${batch.actualQty.toLocaleString()}` : ""}
          </p>
        </div>

        {/* Warning banner */}
        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-danger-tint)] bg-[var(--color-danger-tint)] px-4 py-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-danger-foreground)]" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-small font-semibold text-[var(--color-danger-foreground)]">
              This will deduct stock from raw materials.
            </p>
            <p className="text-caption text-[var(--color-danger-foreground)]">
              This action cannot be undone. Stock will be deducted based on the formulation's ingredient quantities.
            </p>
          </div>
        </div>

        {/* Ingredient stock summary */}
        {ingredients.length > 0 && (
          <div className="space-y-2">
            <p className="text-small font-medium">Ingredients to be deducted</p>
            <div className="rounded-lg border border-[var(--color-border)] overflow-hidden">
              <table className="w-full text-small">
                <thead>
                  <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                    <th className="px-3 py-2 text-left text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">
                      Material
                    </th>
                    <th className="px-3 py-2 text-right text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">
                      Deduction
                    </th>
                    <th className="px-3 py-2 text-right text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">
                      Current Stock
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {ingredients.map((ing) => {
                    const scaledQty = totalWeight > 0
                      ? (ing.quantity / totalWeight) * batch.plannedQty
                      : ing.quantity;
                    // Convert to raw material's storage unit for a fair stock comparison
                    const ingUnit = ing.unit.toUpperCase();
                    const matUnit = ing.rawMaterial.unit.toUpperCase();
                    const MASS: Record<string, Record<string, number>> = {
                      KG: { G: 1000, MG: 1_000_000 }, G: { KG: 0.001, MG: 1000 }, MG: { KG: 0.000001, G: 0.001 },
                    };
                    const VOL: Record<string, Record<string, number>> = { L: { ML: 1000 }, ML: { L: 0.001 } };
                    const factor = ingUnit === matUnit ? 1 : (MASS[ingUnit]?.[matUnit] ?? VOL[ingUnit]?.[matUnit] ?? 1);
                    const deduction = scaledQty * factor;
                    const currentStock = ing.rawMaterial.currentStock;
                    const isShort = currentStock < deduction;
                    return (
                      <tr key={ing.id} className="bg-[var(--color-surface)]">
                        <td className="px-3 py-2">
                          <p className="font-medium">{ing.rawMaterial.name}</p>
                          <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">
                            {ing.rawMaterial.code}
                          </p>
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          <span className={isShort ? "text-[var(--color-danger-foreground)] font-semibold" : ""}>
                            {deduction.toFixed(2)} {ing.rawMaterial.unit}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          <span className={isShort ? "text-[var(--color-danger-foreground)]" : "text-[var(--color-foreground-muted)]"}>
                            {currentStock.toLocaleString()} {ing.rawMaterial.unit}
                          </span>
                          {isShort && (
                            <span className="ml-1 text-caption text-[var(--color-danger-foreground)]">⚠</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {ingredients.some((ing) => {
              const scaledQty = totalWeight > 0 ? (ing.quantity / totalWeight) * batch.plannedQty : ing.quantity;
              const ingUnit = ing.unit.toUpperCase();
              const matUnit = ing.rawMaterial.unit.toUpperCase();
              const MASS: Record<string, Record<string, number>> = {
                KG: { G: 1000, MG: 1_000_000 }, G: { KG: 0.001, MG: 1000 }, MG: { KG: 0.000001, G: 0.001 },
              };
              const VOL: Record<string, Record<string, number>> = { L: { ML: 1000 }, ML: { L: 0.001 } };
              const factor = ingUnit === matUnit ? 1 : (MASS[ingUnit]?.[matUnit] ?? VOL[ingUnit]?.[matUnit] ?? 1);
              return ing.rawMaterial.currentStock < scaledQty * factor;
            }) && (
              <p className="text-caption text-[var(--color-danger-foreground)]">
                Some ingredients may be insufficient. The backend will reject completion if stock is too low.
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleComplete}
            disabled={mutation.isPending}
          >
            {mutation.isPending && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Complete Batch
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
