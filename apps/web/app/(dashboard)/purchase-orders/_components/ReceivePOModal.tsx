"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Loader2, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useReceivePO } from "@/lib/queries/purchase-orders";
import { cn } from "@/lib/utils";
import type { POItem } from "@/types/purchase-order";

interface ReceivePOModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  poId: string;
  poNumber: string;
  items: POItem[];
}

export function ReceivePOModal({
  open, onOpenChange, poId, poNumber, items,
}: ReceivePOModalProps) {
  const receiveMutation = useReceivePO(poId);

  function defaultQtys() {
    return Object.fromEntries(
      items.map((i) => [i.id, String(Math.max(0, i.quantity - i.receivedQty))]),
    );
  }

  const [receiveQtys, setReceiveQtys] = useState<Record<string, string>>(defaultQtys);

  const pendingItems = items.filter((i) => i.receivedQty < i.quantity);
  const hasAnyQty = pendingItems.some((i) => Number(receiveQtys[i.id] ?? 0) > 0);
  const overItems = pendingItems.filter((i) => {
    const remaining = i.quantity - i.receivedQty;
    return Number(receiveQtys[i.id] ?? 0) > remaining;
  });

  async function handleSubmit() {
    if (overItems.length > 0) {
      toast.error(`${overItems[0].productName}: received qty exceeds remaining.`);
      return;
    }
    const payload = pendingItems
      .map((item) => ({ itemId: item.id, receivedQty: Number(receiveQtys[item.id] ?? 0) }))
      .filter((i) => i.receivedQty > 0);
    if (!payload.length) {
      toast.error("Enter at least one received quantity.");
      return;
    }
    await receiveMutation.mutateAsync(payload);
    onOpenChange(false);
  }

  const completedCount = items.filter((i) => i.receivedQty >= i.quantity).length;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (v) setReceiveQtys(defaultQtys());
        onOpenChange(v);
      }}
    >
      {/*
        DialogContent has `sm:max-w-sm` baked in — override with inline style so
        it wins regardless of Tailwind CSS generation order.
        width: min(880px, 95vw) = 880px on desktop, 95% on tablet/mobile.
      */}
      <DialogContent
        className="flex flex-col max-h-[85vh] p-0 gap-0"
        style={{ width: "min(880px, 95vw)", maxWidth: "min(880px, 95vw)" }}
      >
        {/* ── Fixed header ── */}
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b border-[var(--color-border)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="text-h2 flex items-center gap-2">
                <PackageCheck size={18} aria-hidden="true" />
                Receive Goods
              </DialogTitle>
              <p className="mt-1 text-small text-[var(--color-foreground-muted)]">
                <span className="font-mono font-medium text-[var(--color-foreground)]">{poNumber}</span>
                {" — "}Enter the quantity received for each item.
              </p>
            </div>
            {completedCount > 0 && (
              <span className="shrink-0 flex items-center gap-1.5 rounded-full px-2.5 py-1 bg-[var(--color-success-tint)] text-[var(--color-success-foreground)] text-caption font-medium">
                <CheckCircle2 size={12} aria-hidden="true" />
                {completedCount}/{items.length} complete
              </span>
            )}
          </div>
        </DialogHeader>

        {/* ── Scrollable table ── */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <table className="w-full border-collapse table-fixed">
            {/* Sticky column headers */}
            <colgroup>
              <col style={{ width: "38%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "20%" }} />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
              <tr>
                <th className="px-5 py-3 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] whitespace-nowrap">
                  Material / Product
                </th>
                <th className="px-3 py-3 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] whitespace-nowrap">
                  Ordered
                </th>
                <th className="px-3 py-3 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] whitespace-nowrap">
                  Received
                </th>
                <th className="px-3 py-3 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] whitespace-nowrap">
                  Remaining
                </th>
                <th className="px-5 py-3 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] whitespace-nowrap">
                  Receiving Now
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--color-border)]">
              {items.map((item) => {
                const remaining = item.quantity - item.receivedQty;
                const isComplete = remaining <= 0;
                const inputVal = receiveQtys[item.id] ?? "0";
                const isOver = !isComplete && Number(inputVal) > remaining;

                return (
                  <tr
                    key={item.id}
                    className={cn(
                      "hover:bg-[var(--color-surface-muted)] transition-colors",
                      isComplete && "opacity-60 bg-[var(--color-surface-muted)]",
                    )}
                  >
                    {/* Material name — truncated to 2 lines */}
                    <td className="px-5 py-3 align-middle">
                      <p className="text-small font-medium text-[var(--color-foreground)] overflow-hidden"
                        style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
                        {item.productName}
                      </p>
                      {item.spec && (
                        <p className="text-caption text-[var(--color-foreground-subtle)] truncate mt-0.5">
                          {item.spec}
                        </p>
                      )}
                      {!item.rawMaterialId && (
                        <p className="flex items-center gap-1 text-caption text-[var(--color-foreground-subtle)] italic mt-0.5">
                          <Info size={10} aria-hidden="true" />
                          No raw material linked
                        </p>
                      )}
                    </td>

                    {/* Ordered */}
                    <td className="px-3 py-3 text-right align-middle">
                      <span className="font-mono text-small">{item.quantity}</span>
                      <span className="ml-1 text-caption text-[var(--color-foreground-subtle)]">{item.unit}</span>
                    </td>

                    {/* Received */}
                    <td className="px-3 py-3 text-right align-middle">
                      {item.receivedQty > 0 ? (
                        <>
                          <span className="font-mono text-small text-[var(--color-success-foreground)] font-medium">
                            {item.receivedQty}
                          </span>
                          <span className="ml-1 text-caption text-[var(--color-foreground-subtle)]">{item.unit}</span>
                        </>
                      ) : (
                        <span className="text-small text-[var(--color-foreground-subtle)]">—</span>
                      )}
                    </td>

                    {/* Remaining */}
                    <td className="px-3 py-3 text-right align-middle">
                      {isComplete ? (
                        <span className="inline-flex items-center gap-1 text-caption font-medium text-[var(--color-success-foreground)]">
                          <CheckCircle2 size={11} aria-hidden="true" />
                          Done
                        </span>
                      ) : (
                        <>
                          <span className="font-mono text-small font-medium">{remaining}</span>
                          <span className="ml-1 text-caption text-[var(--color-foreground-subtle)]">{item.unit}</span>
                        </>
                      )}
                    </td>

                    {/* Receiving Now — inline input */}
                    <td className="px-5 py-3 align-middle">
                      {isComplete ? (
                        <span className="block text-right text-caption text-[var(--color-foreground-subtle)]">—</span>
                      ) : (
                        <div className="flex flex-col items-end gap-1">
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min={0}
                              max={remaining}
                              step="any"
                              value={inputVal}
                              onChange={(e) =>
                                setReceiveQtys((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              className={cn(
                                "h-8 w-20 text-right font-mono text-small",
                                isOver && "border-[var(--color-danger)]",
                              )}
                              aria-invalid={isOver}
                            />
                            <span className="text-caption text-[var(--color-foreground-subtle)] w-8 shrink-0 truncate">
                              {item.unit}
                            </span>
                          </div>
                          {isOver && (
                            <div className="flex items-center gap-1 text-caption text-[var(--color-danger)]">
                              <AlertTriangle size={10} aria-hidden="true" />
                              Max {remaining}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* ── Fixed footer ── */}
        <DialogFooter className="px-6 py-4 border-t border-[var(--color-border)] shrink-0">
          <p className="flex-1 text-caption text-[var(--color-foreground-subtle)]">
            Linked raw materials will have stock incremented automatically.
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={receiveMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={receiveMutation.isPending || !hasAnyQty || overItems.length > 0}
            >
              {receiveMutation.isPending && (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              )}
              Receive Goods
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
