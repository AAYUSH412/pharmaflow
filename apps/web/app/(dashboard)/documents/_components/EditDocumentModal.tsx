"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateDocument } from "@/lib/queries/documents";
import type { DocumentRecord, DocumentType } from "@/types/document";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/types/document";

const schema = z.object({
  name: z.string().min(1, "Name is required").max(255),
  type: z.string().min(1, "Type is required"),
  category: z.string().max(100).optional().or(z.literal("")),
  description: z.string().max(2000).optional().or(z.literal("")),
  tags: z.string().max(500).optional().or(z.literal("")),
  expiresAt: z.string().optional().or(z.literal("")),
});

type EditFormValues = z.infer<typeof schema>;

interface EditDocumentModalProps {
  open: boolean;
  onClose: () => void;
  document: DocumentRecord;
}

export function EditDocumentModal({ open, onClose, document }: EditDocumentModalProps) {
  const mutation = useUpdateDocument(document.id);

  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<EditFormValues>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (open) {
      reset({
        name: document.name,
        type: document.type,
        category: document.category ?? "",
        description: document.description ?? "",
        tags: (document.tags ?? []).join(", "),
        expiresAt: document.expiresAt ? document.expiresAt.split("T")[0] : "",
      });
    }
  }, [open, reset, document]);

  async function onSubmit(data: EditFormValues) {
    const tags = data.tags
      ? data.tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];
    await mutation.mutateAsync({
      name: data.name,
      type: data.type,
      category: data.category || undefined,
      description: data.description || undefined,
      tags,
      expiresAt: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
    });
    onClose();
  }

  const typeValue = watch("type");

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Document</DialogTitle>
        </DialogHeader>

        <form id="edit-doc-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-name" className="text-small font-medium">
              Name <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Input
              id="edit-name"
              {...register("name")}
              aria-invalid={!!errors.name}
              className="text-small"
            />
            {errors.name && <p className="text-caption text-[var(--color-danger)]" role="alert">{errors.name.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-small font-medium">
              Type <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Select value={typeValue} onValueChange={(v) => setValue("type", v, { shouldDirty: true })}>
              <SelectTrigger className="text-small" aria-invalid={!!errors.type}>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t} className="text-small">
                    {DOCUMENT_TYPE_LABELS[t as DocumentType]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.type && <p className="text-caption text-[var(--color-danger)]" role="alert">{errors.type.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-category" className="text-small font-medium">Category</Label>
            <Input
              id="edit-category"
              placeholder="e.g. Incoming, Annual"
              {...register("category")}
              className="text-small"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-desc" className="text-small font-medium">Description</Label>
            <Textarea
              id="edit-desc"
              rows={3}
              {...register("description")}
              className="resize-none text-small"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-tags" className="text-small font-medium">Tags</Label>
            <Input
              id="edit-tags"
              placeholder="comma-separated tags"
              {...register("tags")}
              className="text-small"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-expiry" className="text-small font-medium">Expiry date</Label>
            <Input
              id="edit-expiry"
              type="date"
              {...register("expiresAt")}
              className="text-small"
            />
          </div>
        </form>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting || mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-doc-form"
            disabled={isSubmitting || mutation.isPending}
          >
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
