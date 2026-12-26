"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  reasonRequired?: boolean;
  onConfirm: (reason?: string) => void;
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  reasonRequired = false,
  onConfirm,
  loading = false,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState("");

  function handleConfirm() {
    onConfirm(reasonRequired ? reason : undefined);
    setReason("");
  }

  function handleCancel() {
    onOpenChange(false);
    setReason("");
  }

  const confirmDisabled = loading || (reasonRequired && reason.trim().length < 10);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !loading) handleCancel(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-small text-[var(--color-foreground-muted)]">
            {message}
          </DialogDescription>
        </DialogHeader>

        {reasonRequired && (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-reason" className="text-small font-medium">
              Reason <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Textarea
              id="confirm-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason (minimum 10 characters)"
              rows={3}
              className="resize-none text-small"
            />
            {reason.length > 0 && reason.trim().length < 10 && (
              <p className="text-caption text-[var(--color-danger)]">
                Reason must be at least 10 characters.
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={variant === "destructive" ? "destructive" : "default"}
            onClick={handleConfirm}
            disabled={confirmDisabled}
          >
            {loading && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
