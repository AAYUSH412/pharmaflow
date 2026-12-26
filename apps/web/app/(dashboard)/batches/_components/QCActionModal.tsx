"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Loader2, X } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateQCStatus } from "@/lib/queries/batches";
import type { BatchRecord } from "@/types/batch";

const approveSchema = z.object({
  notes: z.string().max(2000).optional().or(z.literal("")),
});

const rejectSchema = z.object({
  notes: z.string().min(10, "Reason must be at least 10 characters").max(2000),
});

type FormValues = { notes: string };

interface QCActionModalProps {
  open: boolean;
  onClose: () => void;
  batch: BatchRecord;
  action: "approve" | "reject";
}

export function QCActionModal({ open, onClose, batch, action }: QCActionModalProps) {
  const isApprove = action === "approve";
  const mutation = useUpdateQCStatus(batch.id);

  const {
    register, handleSubmit, reset, formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(isApprove ? approveSchema : rejectSchema) as never,
    defaultValues: { notes: "" },
  });

  useEffect(() => {
    if (open) reset({ notes: "" });
  }, [open, reset]);

  async function onSubmit(data: FormValues) {
    await mutation.mutateAsync({
      qcStatus: isApprove ? "PASSED" : "FAILED",
      qcNotes: data.notes || undefined,
    });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className={isApprove ? "text-[var(--color-success-foreground)]" : "text-[var(--color-danger-foreground)]"}>
            {isApprove ? "Approve QC" : "Reject QC"}
          </DialogTitle>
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

        <form id="qc-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qc-notes" className="text-small font-medium">
              {isApprove ? "Notes" : "Rejection reason"}
              {!isApprove && <span className="ml-0.5 text-[var(--color-danger)]" aria-hidden="true">*</span>}
            </Label>
            <Textarea
              id="qc-notes"
              rows={3}
              placeholder={isApprove
                ? "Assay 98%, LOD 2.3%… (optional)"
                : "State the reason for rejection — min 10 characters"}
              {...register("notes")}
              className="resize-none text-small"
              aria-invalid={!!errors.notes}
              aria-describedby={errors.notes ? "qc-notes-error" : undefined}
            />
            {errors.notes && (
              <p id="qc-notes-error" className="text-caption text-[var(--color-danger)]" role="alert">
                {errors.notes.message}
              </p>
            )}
          </div>
        </form>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting || mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="qc-form"
            variant={isApprove ? "default" : "destructive"}
            disabled={isSubmitting || mutation.isPending}
            className={isApprove ? "bg-[var(--color-success)] hover:bg-[var(--color-success-foreground)] text-white" : ""}
          >
            {(isSubmitting || mutation.isPending) && (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            )}
            {isApprove
              ? <><Check size={14} aria-hidden="true" /> Approve QC</>
              : <><X size={14} aria-hidden="true" /> Reject QC</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
