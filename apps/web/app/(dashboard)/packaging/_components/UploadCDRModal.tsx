"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useUploadPackagingFile } from "@/lib/queries/packaging";
import { extractApiMessage } from "@/lib/toast";
import { cn } from "@/lib/utils";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

interface UploadCDRModalProps {
  open: boolean;
  onClose: () => void;
  packagingId: string;
  batchNumber: string;
}

export function UploadCDRModal({ open, onClose, packagingId, batchNumber }: UploadCDRModalProps) {
  const mutation = useUploadPackagingFile(packagingId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedFile(null);
      setNotes("");
      setFileError(null);
    }
  }, [open]);

  function handleFileChange(file: File) {
    if (file.size > MAX_FILE_SIZE) {
      setFileError("File exceeds 50 MB limit.");
      return;
    }
    // CDR has no standard MIME — rely on extension for design files
    const allowedExt = /\.(pdf|jpg|jpeg|png|cdr|ai|eps|psd)$/i;
    const allowedMime = [
      "application/pdf", "image/jpeg", "image/png",
      "image/vnd.adobe.photoshop", "application/postscript",
      "application/octet-stream",  // CDR/generic
      "application/x-cdr", "image/x-cdr", "application/cdr",
      "application/coreldraw", "application/vnd.corel-draw", "application/x-coreldraw",
    ];
    if (!allowedMime.includes(file.type) && !allowedExt.test(file.name)) {
      setFileError("Supported formats: PDF, JPG, PNG, CDR, AI, EPS, PSD — max 50 MB.");
      return;
    }
    setFileError(null);
    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile) { setFileError("Please select a file."); return; }
    const fd = new FormData();
    fd.append("file", selectedFile);
    if (notes.trim()) fd.append("notes", notes.trim());
    try {
      await mutation.mutateAsync(fd);
      onClose();
    } catch (err) {
      setFileError(extractApiMessage(err));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Artwork File</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-caption text-[var(--color-foreground-muted)]">
            Batch: <span className="font-mono font-medium">{batchNumber}</span>
          </p>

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
            aria-label="Click or drag to upload artwork file"
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="sr-only"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileChange(f); }}
            />
            {selectedFile ? (
              <div className="flex items-center justify-center gap-2">
                <span className="text-small font-medium text-[var(--color-foreground)]">{selectedFile.name}</span>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}
                  className="rounded-full p-0.5 hover:bg-[var(--color-surface-muted)] text-[var(--color-foreground-muted)]"
                  aria-label="Remove selected file"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <Upload size={24} className="mx-auto text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                <p className="text-small text-[var(--color-foreground-muted)]">Click or drag & drop</p>
                <p className="text-caption text-[var(--color-foreground-subtle)]">
                  PDF, JPG, PNG, CDR, AI, EPS — max 50 MB
                </p>
              </div>
            )}
          </div>
          {fileError && <p className="text-caption text-[var(--color-danger)]" role="alert">{fileError}</p>}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cdr-notes" className="text-small font-medium">Version notes (optional)</Label>
            <Input
              id="cdr-notes"
              placeholder="e.g. Version 2 — updated front panel"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="text-small"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleUpload} disabled={!selectedFile || mutation.isPending}>
            {mutation.isPending && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            <Upload size={14} aria-hidden="true" />
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
