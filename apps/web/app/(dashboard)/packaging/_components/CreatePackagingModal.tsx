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
import { useCreatePackaging } from "@/lib/queries/packaging";
import { useBatches } from "@/lib/queries/batches";

const schema = z.object({
  batchId: z.string().uuid("Select a batch"),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

interface CreatePackagingModalProps {
  open: boolean;
  onClose: (newId?: string) => void;
  prefillBatchId?: string;
}

export function CreatePackagingModal({ open, onClose, prefillBatchId }: CreatePackagingModalProps) {
  const mutation = useCreatePackaging();
  const { data: batchesData } = useBatches({ limit: 100 });
  const batches = batchesData?.data ?? [];

  const { handleSubmit, control, register, reset, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { batchId: prefillBatchId ?? "", notes: "" },
  });

  useEffect(() => {
    if (open) reset({ batchId: prefillBatchId ?? "", notes: "" });
  }, [open, reset, prefillBatchId]);

  async function onSubmit(data: FormValues) {
    const result = await mutation.mutateAsync({
      batchId: data.batchId,
      notes: data.notes || undefined,
    });
    onClose(result.id);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent style={{ width: "min(600px, 95vw)", maxWidth: "min(600px, 95vw)" }}>
        <DialogHeader>
          <DialogTitle>New Packaging Record</DialogTitle>
        </DialogHeader>

        <form id="create-packaging-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="text-small font-medium">
              Batch <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Controller
              name="batchId"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger aria-invalid={!!errors.batchId} autoFocus>
                    <SelectValue placeholder="Select batch…" />
                  </SelectTrigger>
                  <SelectContent>
                    {batches.map((b) => (
                      <SelectItem key={b.id} value={b.id} className="text-small">
                        <span className="font-mono font-medium">{b.batchNumber}</span>
                        <span className="ml-2 text-[var(--color-foreground-subtle)]">{b.formulation.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.batchId && (
              <p className="text-caption text-[var(--color-danger)]" role="alert">{errors.batchId.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pkg-notes" className="text-small font-medium">Notes (optional)</Label>
            <Textarea
              id="pkg-notes"
              rows={3}
              placeholder="Initial notes about this packaging…"
              {...register("notes")}
              className="resize-none text-small"
            />
          </div>
        </form>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onClose()} disabled={isSubmitting || mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="create-packaging-form" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Create Record
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
