"use client";

import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useUpdatePackagingStatus } from "@/lib/queries/packaging";
import type { PackagingApproval, PackagingStatus } from "@/types/packaging";
import { PACKAGING_STATUS_TRANSITIONS } from "@/types/packaging";
import { PACKAGING_STATUS_CONFIG } from "./PackagingStatusBadge";

const schema = z.object({
  status: z.string().min(1, "Select a status"),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

interface PackagingStatusModalProps {
  open: boolean;
  onClose: () => void;
  packaging: PackagingApproval;
}

export function PackagingStatusModal({ open, onClose, packaging }: PackagingStatusModalProps) {
  const mutation = useUpdatePackagingStatus(packaging.id);
  const nextStatuses = PACKAGING_STATUS_TRANSITIONS[packaging.status] ?? [];

  const { handleSubmit, control, register, reset, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { status: nextStatuses[0] ?? "", notes: "" },
  });

  useEffect(() => {
    if (open) reset({ status: nextStatuses[0] ?? "", notes: "" });
  }, [open, reset]);

  async function onSubmit(data: FormValues) {
    await mutation.mutateAsync({
      status: data.status as PackagingStatus,
      notes: data.notes || undefined,
    });
    onClose();
  }

  if (nextStatuses.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Update Status</DialogTitle>
        </DialogHeader>

        {/* Current status summary */}
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3 space-y-1">
          <p className="text-small font-medium">{packaging.batch.batchNumber}</p>
          <p className="text-caption text-[var(--color-foreground-muted)]">{packaging.batch.formulation.name}</p>
          <p className="text-caption text-[var(--color-foreground-subtle)]">
            Current: {PACKAGING_STATUS_CONFIG[packaging.status]?.label}
          </p>
        </div>

        <form id="pkg-status-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="text-small font-medium">
              New Status <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger autoFocus>
                    <SelectValue placeholder="Select status…" />
                  </SelectTrigger>
                  <SelectContent>
                    {nextStatuses.map((s) => (
                      <SelectItem key={s} value={s} className="text-small">
                        {PACKAGING_STATUS_CONFIG[s]?.label ?? s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.status && <p className="text-caption text-[var(--color-danger)]" role="alert">{errors.status.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pkg-status-notes" className="text-small font-medium">Notes</Label>
            <Textarea
              id="pkg-status-notes"
              rows={3}
              placeholder="Optional notes for this status change…"
              {...register("notes")}
              className="resize-none text-small"
            />
          </div>
        </form>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting || mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="pkg-status-form" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Update Status
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
