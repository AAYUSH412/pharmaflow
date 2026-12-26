"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useUpdatePOStatus } from "@/lib/queries/purchase-orders";
import { cn } from "@/lib/utils";
import type { POStatus } from "@/types/purchase-order";
import { PO_STATUS_CONFIG } from "./POStatusBadge";

const ACTION_LABELS: Partial<Record<POStatus, string>> = {
  SENT:             "Send to Supplier",
  CONFIRMED:        "Mark as Confirmed",
  PARTIAL_DELIVERY: "Mark as Partial Delivery",
  COMPLETED:        "Mark as Completed",
  CANCELLED:        "Cancel Purchase Order",
};

const DESCRIPTIONS: Partial<Record<POStatus, string>> = {
  SENT:             "This will send the purchase order to the supplier. You can still edit it until confirmed.",
  CONFIRMED:        "The supplier has confirmed this purchase order.",
  PARTIAL_DELIVERY: "Some goods have been received. Use 'Receive Goods' to record quantities.",
  COMPLETED:        "All goods have been received and this PO is complete.",
  CANCELLED:        "Cancel this purchase order. This cannot be undone.",
};

interface POStatusModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  poId: string;
  poNumber: string;
  currentStatus: POStatus;
  targetStatus: POStatus;
}

export function POStatusModal({
  open, onOpenChange, poId, poNumber, currentStatus, targetStatus,
}: POStatusModalProps) {
  const updateStatus = useUpdatePOStatus(poId);
  const isDestructive = targetStatus === "CANCELLED";
  const cfg = PO_STATUS_CONFIG[targetStatus];
  const fromCfg = PO_STATUS_CONFIG[currentStatus];

  async function handleConfirm() {
    await updateStatus.mutateAsync(targetStatus);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-h2">
            {ACTION_LABELS[targetStatus] ?? `Move to ${cfg.label}`}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* From → To */}
          <div className="flex items-center gap-3 rounded-lg bg-[var(--color-surface-muted)] px-4 py-3">
            <span className={cn(
              "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
              fromCfg.badge,
            )}>
              <span className={cn("h-1.5 w-1.5 rounded-full", fromCfg.dot)} />
              {fromCfg.label}
            </span>
            <span className="text-small text-[var(--color-foreground-subtle)]">→</span>
            <span className={cn(
              "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
              cfg.badge,
            )}>
              <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />
              {cfg.label}
            </span>
          </div>

          <p className="text-small text-[var(--color-foreground-muted)]">
            <span className="font-medium font-mono text-[var(--color-foreground)]">{poNumber}</span>
            {" — "}
            {DESCRIPTIONS[targetStatus] ?? `Move this purchase order to ${cfg.label}.`}
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={updateStatus.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={updateStatus.isPending}
            variant={isDestructive ? "destructive" : "default"}
          >
            {updateStatus.isPending && (
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            )}
            {ACTION_LABELS[targetStatus] ?? `Move to ${cfg.label}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
