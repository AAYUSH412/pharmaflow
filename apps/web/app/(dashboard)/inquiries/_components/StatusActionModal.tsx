"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useUpdateInquiryStatus } from "@/lib/queries/inquiries";
import { cn } from "@/lib/utils";
import type { InquiryStatus } from "@/types/inquiry";
import { STATUS_CONFIG } from "./InquiryStatusBadge";

const FOLLOW_UP_TYPES = ["CALL", "EMAIL", "MEETING", "STATUS_UPDATE"] as const;
const FOLLOW_UP_LABELS: Record<string, string> = {
  CALL: "Call", EMAIL: "Email", MEETING: "Meeting", STATUS_UPDATE: "Status Update",
};

// Irreversible transitions that require a confirm modal with notes
const CONFIRM_REQUIRED: InquiryStatus[] = ["CLOSED_WON", "CLOSED_LOST", "CONFIRMED"];

interface StatusActionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inquiryId: string;
  inquiryNumber: string;
  currentStatus: InquiryStatus;
  targetStatus: InquiryStatus;
}

export function StatusActionModal({
  open, onOpenChange, inquiryId, inquiryNumber, currentStatus, targetStatus,
}: StatusActionModalProps) {
  const [notes, setNotes] = useState("");
  const [followUpType, setFollowUpType] = useState<string>("STATUS_UPDATE");
  const updateStatus = useUpdateInquiryStatus(inquiryId);

  const isDestructive = targetStatus === "CLOSED_LOST";
  const isIrreversible = CONFIRM_REQUIRED.includes(targetStatus);
  const cfg = STATUS_CONFIG[targetStatus];
  const fromCfg = STATUS_CONFIG[currentStatus];

  async function handleConfirm() {
    await updateStatus.mutateAsync({
      status: targetStatus,
      notes: notes.trim() || undefined,
      followUpType: notes.trim() ? followUpType : undefined,
    });
    setNotes("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-h2">
            {isIrreversible ? "Confirm status change" : "Update status"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* From → To visual */}
          <div className="flex items-center gap-3 rounded-lg bg-[var(--color-surface-muted)] px-4 py-3">
            <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium", fromCfg.badge)}>
              <span className={cn("h-1.5 w-1.5 rounded-full", fromCfg.dot)} aria-hidden="true" />
              {fromCfg.label}
            </span>
            <span className="text-small text-[var(--color-foreground-subtle)]">→</span>
            <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium", cfg.badge)}>
              <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} aria-hidden="true" />
              {cfg.label}
            </span>
          </div>

          {isIrreversible && (
            <p className="text-small text-[var(--color-foreground-muted)]">
              {targetStatus === "CLOSED_WON"
                ? `Moving "${inquiryNumber}" to Closed Won. This is a terminal state.`
                : targetStatus === "CLOSED_LOST"
                ? `Moving "${inquiryNumber}" to Closed Lost. This is a terminal state.`
                : `Confirming "${inquiryNumber}". Confirmed inquiries can only be closed.`}
            </p>
          )}

          {/* Optional notes */}
          <div className="space-y-1.5">
            <Label className="text-small font-medium">
              Notes
              <span className="ml-1 text-caption text-[var(--color-foreground-subtle)]">(optional)</span>
            </Label>
            <Textarea
              rows={3}
              placeholder="Add context about this status change…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="resize-none text-small"
            />
          </div>

          {/* Follow-up type — shown when notes are entered */}
          {notes.trim() && (
            <div className="space-y-1.5">
              <Label className="text-small font-medium">Log as</Label>
              <Select value={followUpType} onValueChange={setFollowUpType}>
                <SelectTrigger className="text-small">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FOLLOW_UP_TYPES.map((t) => (
                    <SelectItem key={t} value={t} className="text-small">
                      {FOLLOW_UP_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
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
            Move to {cfg.label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
