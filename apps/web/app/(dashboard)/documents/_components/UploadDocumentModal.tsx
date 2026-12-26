"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Upload, X } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useUploadDocument } from "@/lib/queries/documents";
import { useSuppliers } from "@/lib/queries/suppliers";
import { useCustomers } from "@/lib/queries/customers";
import { useBatches } from "@/lib/queries/batches";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/types/document";
import { cn } from "@/lib/utils";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const schema = z.object({
  name: z.string().min(1, "Name is required").max(255),
  type: z.string().min(1, "Select a document type"),
  category: z.string().max(100).optional().or(z.literal("")),
  description: z.string().max(2000).optional().or(z.literal("")),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  customerId: z.string().uuid().optional().or(z.literal("")),
  batchId: z.string().uuid().optional().or(z.literal("")),
  tags: z.string().max(500).optional().or(z.literal("")),
  expiresAt: z.string().optional().or(z.literal("")),
});

type UploadFormValues = z.infer<typeof schema>;

interface UploadDocumentModalProps {
  open: boolean;
  onClose: () => void;
}

export function UploadDocumentModal({ open, onClose }: UploadDocumentModalProps) {
  const mutation = useUploadDocument();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const { data: suppliersData } = useSuppliers({ limit: 100 });
  const { data: customersData } = useCustomers({ limit: 100 });
  const { data: batchesData } = useBatches({ limit: 100 });
  const suppliers = suppliersData?.data ?? [];
  const customers = customersData?.data ?? [];
  const batches = batchesData?.data ?? [];

  const {
    register, handleSubmit, control, reset, setValue, formState: { errors, isSubmitting },
  } = useForm<UploadFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "", type: "", category: "", description: "",
      supplierId: "", customerId: "", batchId: "", tags: "", expiresAt: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset();
      setSelectedFile(null);
      setFileError(null);
    }
  }, [open, reset]);

  function handleFileChange(file: File) {
    if (file.size > MAX_FILE_SIZE) {
      setFileError("File exceeds 10 MB limit.");
      return;
    }
    const allowed = ["application/pdf", "image/jpeg", "image/png", "image/tiff",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!allowed.includes(file.type) && !file.name.match(/\.(pdf|jpg|jpeg|png|tiff|tif|doc|docx)$/i)) {
      setFileError("Unsupported file type. Allowed: PDF, JPG, PNG, TIFF, DOC, DOCX.");
      return;
    }
    setFileError(null);
    setSelectedFile(file);
    // Auto-fill name from filename (strip extension)
    setValue("name", file.name.replace(/\.[^/.]+$/, ""), { shouldValidate: false });
  }

  async function onSubmit(data: UploadFormValues) {
    if (!selectedFile) { setFileError("Please select a file."); return; }
    const fd = new FormData();
    fd.append("file", selectedFile);
    fd.append("name", data.name);
    fd.append("type", data.type);
    if (data.category) fd.append("category", data.category);
    if (data.description) fd.append("description", data.description);
    if (data.supplierId) fd.append("supplierId", data.supplierId);
    if (data.customerId) fd.append("customerId", data.customerId);
    if (data.batchId) fd.append("batchId", data.batchId);
    if (data.tags) fd.append("tags", data.tags);
    if (data.expiresAt) fd.append("expiresAt", new Date(data.expiresAt).toISOString());
    fd.append("isPublic", "false");

    await mutation.mutateAsync(fd);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent
        className="flex flex-col gap-0 p-0 max-h-[90vh] overflow-hidden"
        style={{ width: "min(640px, 95vw)", maxWidth: "min(640px, 95vw)" }}
      >
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-[var(--color-border)] shrink-0">
          <DialogTitle>Upload Document</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Drop zone */}
          <div
            className={cn(
              "relative rounded-xl border-2 border-dashed transition-colors cursor-pointer px-6 py-8 text-center",
              isDragOver
                ? "border-[var(--color-primary)] bg-[var(--color-primary-tint)]"
                : "border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-muted)]",
            )}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              const f = e.dataTransfer.files[0];
              if (f) handleFileChange(f);
            }}
            role="button"
            tabIndex={0}
            aria-label="Click or drag to upload a file"
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.tiff,.tif,.doc,.docx"
              className="sr-only"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileChange(f); }}
            />
            {selectedFile ? (
              <div className="flex items-center justify-center gap-2">
                <span className="text-small font-medium text-[var(--color-foreground)]">{selectedFile.name}</span>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setSelectedFile(null); setValue("name", ""); }}
                  className="rounded-full p-0.5 hover:bg-[var(--color-surface-muted)] text-[var(--color-foreground-muted)]"
                  aria-label="Remove selected file"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <Upload size={24} className="mx-auto text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                <p className="text-small text-[var(--color-foreground-muted)]">
                  Click to select or drag & drop
                </p>
                <p className="text-caption text-[var(--color-foreground-subtle)]">
                  PDF, JPG, PNG, TIFF, DOC, DOCX — max 10 MB
                </p>
              </div>
            )}
          </div>
          {fileError && <p className="text-caption text-[var(--color-danger)]" role="alert">{fileError}</p>}

          {/* Name */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="doc-name" className="text-small font-medium">
              Name <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Input
              id="doc-name"
              placeholder="e.g. Glucosamine COA Batch 2026"
              {...register("name")}
              aria-invalid={!!errors.name}
              className="text-small"
            />
            {errors.name && <p className="text-caption text-[var(--color-danger)]" role="alert">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Type */}
            <div className="flex flex-col gap-1.5">
              <Label className="text-small font-medium">
                Type <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
              </Label>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-invalid={!!errors.type}>
                      <SelectValue placeholder="Select type…" />
                    </SelectTrigger>
                    <SelectContent>
                      {DOCUMENT_TYPES.map((t) => (
                        <SelectItem key={t} value={t} className="text-small">
                          {DOCUMENT_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.type && <p className="text-caption text-[var(--color-danger)]" role="alert">{errors.type.message}</p>}
            </div>

            {/* Expiry */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="doc-expiry" className="text-small font-medium">Expiry date</Label>
              <Input
                id="doc-expiry"
                type="date"
                {...register("expiresAt")}
                className="text-small"
              />
            </div>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="doc-desc" className="text-small font-medium">Description</Label>
            <Textarea
              id="doc-desc"
              rows={2}
              placeholder="Brief description of this document…"
              {...register("description")}
              className="resize-none text-small"
            />
          </div>

          {/* Tags */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="doc-tags" className="text-small font-medium">Tags</Label>
            <Input
              id="doc-tags"
              placeholder="comma-separated e.g. glucosamine, batch-2026, coa"
              {...register("tags")}
              className="text-small"
            />
            <p className="text-caption text-[var(--color-foreground-subtle)]">Separate multiple tags with commas</p>
          </div>

          {/* Supplier / Customer */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label className="text-small font-medium">Supplier (optional)</Label>
              <Controller
                name="supplierId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || ""} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="text-small text-[var(--color-foreground-subtle)]">— None —</SelectItem>
                      {suppliers.map((s) => (
                        <SelectItem key={s.id} value={s.id} className="text-small">{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-small font-medium">Customer (optional)</Label>
              <Controller
                name="customerId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || ""} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="text-small text-[var(--color-foreground-subtle)]">— None —</SelectItem>
                      {customers.map((c) => (
                        <SelectItem key={c.id} value={c.id} className="text-small">{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {/* Batch */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-small font-medium">Batch (optional)</Label>
            <Controller
              name="batchId"
              control={control}
              render={({ field }) => (
                <Select value={field.value || ""} onValueChange={(v) => field.onChange(v === "none" ? "" : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" className="text-small text-[var(--color-foreground-subtle)]">— None —</SelectItem>
                    {batches.map((b) => (
                      <SelectItem key={b.id} value={b.id} className="text-small">
                        <span className="font-mono">{b.batchNumber}</span>
                        <span className="ml-2 text-[var(--color-foreground-subtle)]">{b.formulation.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 border-t border-[var(--color-border)] gap-2 shrink-0">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting || mutation.isPending}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting || mutation.isPending}
          >
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            <Upload size={14} aria-hidden="true" />
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
