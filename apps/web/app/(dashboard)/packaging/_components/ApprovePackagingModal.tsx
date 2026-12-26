"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Loader2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApprovePackaging } from "@/lib/queries/packaging";
import type { PackagingApproval } from "@/types/packaging";

const schema = z.object({
  notes: z.string().max(2000).optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

interface ApprovePackagingModalProps {
  open: boolean;
  onClose: () => void;
  packaging: PackagingApproval;
}

export function ApprovePackagingModal({ open, onClose, packaging }: ApprovePackagingModalProps) {
  const mutation = useApprovePackaging(packaging.id);

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { notes: "" },
  });

  useEffect(() => {
    if (open) reset({ notes: "" });
  }, [open, reset]);

  async function onSubmit(data: FormValues) {
    await mutation.mutateAsync({ notes: data.notes || undefined });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[var(--color-success-foreground)]">Final Approve Packaging</DialogTitle>
        </DialogHeader>

        {/* Summary */}
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3 space-y-1">
          <p className="text-small font-medium">{packaging.batch.batchNumber}</p>
          <p className="text-caption text-[var(--color-foreground-muted)]">{packaging.batch.formulation.name}</p>
          {packaging.version && (
            <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">
              Artwork version: {packaging.version}
            </p>
          )}
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-success-tint)] bg-[var(--color-success-tint)] px-4 py-3">
          <Check size={16} className="mt-0.5 shrink-0 text-[var(--color-success-foreground)]" aria-hidden="true" />
          <p className="text-small text-[var(--color-success-foreground)]">
            <span className="font-semibold">This is a final approval.</span>{" "}
            The packaging record will be locked to FINAL_APPROVED and no further changes can be made.
          </p>
        </div>

        <form id="approve-pkg-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="approve-notes" className="text-small font-medium">Approval notes (optional)</Label>
            <Textarea
              id="approve-notes"
              rows={3}
              placeholder="Notes on the final approval…"
              {...register("notes")}
              className="resize-none text-small"
            />
          </div>
        </form>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting || mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="approve-pkg-form"
            disabled={isSubmitting || mutation.isPending}
            className="bg-[var(--color-success)] hover:bg-[var(--color-success-foreground)] text-white"
          >
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            <Check size={14} aria-hidden="true" />
            Final Approve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
