"use client";

import { type DragEvent, type ChangeEvent, useRef, useState } from "react";
import { FileText, Image, Upload, X, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

// ─── Magic-byte signatures ────────────────────────────────────────────────────
const MAGIC_BYTES: Record<string, number[]> = {
  "application/pdf": [0x25, 0x50, 0x44, 0x46],
  "image/png": [0x89, 0x50, 0x4e, 0x47],
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/jpg": [0xff, 0xd8, 0xff],
};

async function verifyMagicBytes(file: File, mime: string): Promise<boolean> {
  const sig = MAGIC_BYTES[mime];
  if (!sig) return true;
  const buf = await file.slice(0, sig.length).arrayBuffer();
  const bytes = new Uint8Array(buf);
  return sig.every((b, i) => bytes[i] === b);
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface FileUploaderProps {
  accept?: string[];
  maxSizeMB?: number;
  multiple?: boolean;
  disabled?: boolean;
  progress?: number;
  onUpload: (files: File[]) => Promise<void>;
  className?: string;
}

interface SelectedFile {
  file: File;
  id: string;
  error?: string;
}

function fileIcon(type: string) {
  if (type.startsWith("image/")) return <Image size={14} aria-hidden="true" />;
  return <FileText size={14} aria-hidden="true" />;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── Component ────────────────────────────────────────────────────────────────
export function FileUploader({
  accept = ["application/pdf", "image/png", "image/jpeg"],
  maxSizeMB = 10,
  multiple = false,
  disabled = false,
  progress,
  onUpload,
  className,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [uploading, setUploading] = useState(false);

  const acceptStr = accept.join(",");
  const maxBytes = maxSizeMB * 1024 * 1024;

  async function processFiles(raw: File[]) {
    const results: SelectedFile[] = await Promise.all(
      raw.map(async (file) => {
        const id = `${file.name}-${file.size}-${Date.now()}`;
        if (file.size > maxBytes) {
          return { file, id, error: `Exceeds ${maxSizeMB} MB limit` };
        }
        const mimeOk = accept.length === 0 || accept.includes(file.type);
        if (!mimeOk) {
          return { file, id, error: "File type not allowed" };
        }
        const magicOk = await verifyMagicBytes(file, file.type);
        if (!magicOk) {
          return { file, id, error: "File content doesn't match its extension" };
        }
        return { file, id };
      }),
    );
    setFiles((prev) => (multiple ? [...prev, ...results] : results));
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    const raw = Array.from(e.target.files ?? []);
    if (raw.length) processFiles(raw);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    processFiles(Array.from(e.dataTransfer.files));
  }

  function removeFile(id: string) {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }

  async function handleUpload() {
    const valid = files.filter((f) => !f.error).map((f) => f.file);
    if (!valid.length) return;
    setUploading(true);
    try {
      await onUpload(valid);
      setFiles([]);
    } finally {
      setUploading(false);
    }
  }

  const hasErrors = files.some((f) => f.error);
  const hasValid = files.some((f) => !f.error);

  return (
    <div className={cn("space-y-3", className)}>
      {/* Drop zone */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Upload file"
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && !disabled && inputRef.current?.click()}
        className={cn(
          "flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors duration-150",
          "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-tint)]",
          dragging && "border-[var(--color-primary)] bg-[var(--color-primary-tint)]",
          disabled && "pointer-events-none opacity-50",
        )}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-surface-muted)]">
          <Upload size={18} className="text-[var(--color-foreground-muted)]" aria-hidden="true" />
        </div>
        <div>
          <p className="text-small font-medium text-[var(--color-foreground)]">
            Drop files here or{" "}
            <span className="text-[var(--color-primary)] underline">browse</span>
          </p>
          <p className="mt-0.5 text-caption text-[var(--color-foreground-subtle)]">
            {accept.map((a) => a.split("/")[1]?.toUpperCase()).join(", ")} · Max {maxSizeMB} MB
            {multiple ? " · Multiple files" : ""}
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={acceptStr}
        multiple={multiple}
        onChange={handleInputChange}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Selected files list */}
      {files.length > 0 && (
        <ul className="space-y-2" role="list">
          {files.map(({ file, id, error }) => (
            <li
              key={id}
              className={cn(
                "flex items-center gap-3 rounded-md border px-3 py-2",
                error
                  ? "border-[var(--color-danger-tint)] bg-[var(--color-danger-tint)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)]",
              )}
            >
              <span
                className={cn(
                  "flex-shrink-0",
                  error
                    ? "text-[var(--color-danger)]"
                    : "text-[var(--color-foreground-muted)]",
                )}
              >
                {error ? <AlertCircle size={14} aria-hidden="true" /> : fileIcon(file.type)}
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-small font-medium text-[var(--color-foreground)]">
                  {file.name}
                </p>
                {error ? (
                  <p className="text-caption text-[var(--color-danger)]">{error}</p>
                ) : (
                  <p className="text-caption text-[var(--color-foreground-subtle)]">
                    {formatSize(file.size)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => removeFile(id)}
                className="flex-shrink-0 text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground)]"
                aria-label={`Remove ${file.name}`}
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Upload progress */}
      {uploading && progress != null && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-caption text-[var(--color-foreground-muted)]">
              Uploading…
            </span>
            <span className="text-caption font-medium text-[var(--color-foreground)]">
              {progress}%
            </span>
          </div>
          <Progress value={progress} className="h-1.5" />
        </div>
      )}

      {/* Upload button */}
      {hasValid && !uploading && (
        <Button
          type="button"
          size="sm"
          disabled={hasErrors || uploading || disabled}
          onClick={handleUpload}
          className="gap-1.5"
        >
          <CheckCircle2 size={14} aria-hidden="true" />
          Upload {files.filter((f) => !f.error).length} file
          {files.filter((f) => !f.error).length > 1 ? "s" : ""}
        </Button>
      )}
    </div>
  );
}
