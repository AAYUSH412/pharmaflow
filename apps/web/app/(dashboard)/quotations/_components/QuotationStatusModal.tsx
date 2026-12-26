"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useUpdateQuotationStatus } from "@/lib/queries/quotations";
import { cn } from "@/lib/utils";
import type { QuotationStatus } from "@/types/quotation";
import { QUOT_STATUS_CONFIG } from "./QuotationStatusBadge";

const ACTION_LABELS: Partial<Record<QuotationStatus, string>> = {
  SENT: "Send to Customer",
  VIEWED: "Mark as Viewed",
  ACCEPTED: "Mark as Accepted",
  REJECTED: "Mark as Rejected",
  EXPIRED: "Mark as Expired",
};

const DESCRIPTIONS: Partial<Record<QuotationStatus, string>> = {
  SENT: "This will mark the quotation as sent. The customer can be notified separately.",
  VIEWED: "Mark this quotation as viewed by the customer.",
  ACCEPTED: "The customer has accepted this quotation. This is a terminal state.",
  REJECTED: "The customer has rejected this quotation. This is a terminal state.",
  EXPIRED: "Mark this quotation as expired. This is a terminal state.",
};

interface QuotationStatusModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quotationId: string;
  quotationNumber: string;
  currentStatus: QuotationStatus;
  targetStatus: QuotationStatus;
}

export function QuotationStatusModal({
  open, onOpenChange, quotationId, quotationNumber, currentStatus, targetStatus,
}: QuotationStatusModalProps) {
  const updateStatus = useUpdateQuotationStatus(quotationId);
  const isDestructive = targetStatus === "REJECTED" || targetStatus === "EXPIRED";
  const cfg = QUOT_STATUS_CONFIG[targetStatus];
  const fromCfg = QUOT_STATUS_CONFIG[currentStatus];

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
            <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium", fromCfg.badge)}>
              <span className={cn("h-1.5 w-1.5 rounded-full", fromCfg.dot)} />
              {fromCfg.label}
            </span>
            <span className="text-small text-[var(--color-foreground-subtle)]">→</span>
            <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium", cfg.badge)}>
              <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />
              {cfg.label}
            </span>
          </div>

          <p className="text-small text-[var(--color-foreground-muted)]">
            <span className="font-medium text-[var(--color-foreground)]">{quotationNumber}</span>
            {" — "}
            {DESCRIPTIONS[targetStatus] ?? `Move this quotation to ${cfg.label}.`}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={updateStatus.isPending}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={updateStatus.isPending}
            variant={isDestructive ? "destructive" : "default"}
          >
            {updateStatus.isPending && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
            {ACTION_LABELS[targetStatus] ?? `Move to ${cfg.label}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
