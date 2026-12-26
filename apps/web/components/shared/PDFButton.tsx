"use client";

import { useState, useRef } from "react";
import { FileText, Loader2, ExternalLink, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import type { ApiResponse } from "@/types/api";
import { cn } from "@/lib/utils";

type PDFEntity = "invoice" | "quotation" | "po";

const ENTITY_PATHS: Record<PDFEntity, string> = {
  invoice: "invoices",
  quotation: "quotations",
  po: "purchase-orders",
};

interface PDFButtonProps {
  entity: PDFEntity;
  entityId: string;
  /** Pass the existing PDF URL when a PDF has already been generated */
  existingUrl?: string | null;
  /** Deprecated alias kept for backwards compatibility — use existingUrl instead */
  generated?: boolean;
  size?: "sm" | "default";
  className?: string;
  onGenerated?: () => void;
}

export function PDFButton({
  entity,
  entityId,
  existingUrl,
  generated = false,
  size = "default",
  className,
  onGenerated,
}: PDFButtonProps) {
  const [loading, setLoading] = useState(false);
  const [freshUrl, setFreshUrl] = useState<string | null>(null);
  const toastIdRef = useRef<string | number | undefined>(undefined);
  const path = ENTITY_PATHS[entity];

  // DB stores the blobName (not a full URL). A real URL always starts with https://.
  const isBlobName = !!existingUrl && !existingUrl.startsWith("https://");
  // freshUrl is set after (re-)generation or after fetching a fresh SAS URL
  const openUrl = freshUrl ?? (isBlobName ? null : (existingUrl ?? null));
  const hasExisting = !!(existingUrl || generated);

  async function fetchSasUrl() {
    setLoading(true);
    try {
      const res = await api.get<{ success: boolean; data: { url: string } }>(
        `/${path}/${entityId}/pdf-url`
      );
      const url = res.data.data?.url;
      if (url) {
        setFreshUrl(url);
        window.open(url, "_blank", "noopener,noreferrer");
      } else {
        toast.error("Could not retrieve PDF link. Try re-generating.");
      }
    } catch {
      toast.error("Could not retrieve PDF link. Try re-generating.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerate() {
    setLoading(true);
    const toastId = toast.loading("Generating PDF… This may take a moment.", { duration: Infinity });
    toastIdRef.current = toastId;

    try {
      const res = await api.post<ApiResponse<{ url: string; blobName: string }>>(
        `/${path}/${entityId}/generate-pdf`
      );
      const url = res.data.data?.url;
      if (!url) {
        toast.error("PDF generated but download link unavailable. Try again.", { id: toastId });
        return;
      }
      setFreshUrl(url);
      onGenerated?.();
      toast.success("PDF ready — click Open PDF to view.", { id: toastId, duration: 5000 });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data?.message ??
        (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data?.error ??
        "Failed to generate PDF. Please try again.";
      toast.error(msg, { id: toastId });
    } finally {
      setLoading(false);
      toastIdRef.current = undefined;
    }
  }

  // When a PDF exists (either a fresh SAS URL or a blobName in DB), show Open PDF + Re-generate
  if (openUrl || isBlobName) {
    return (
      <div className="flex items-center gap-1.5">
        {openUrl ? (
          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-small font-medium text-[var(--color-foreground)] shadow-sm transition-colors hover:bg-[var(--color-surface-muted)]",
              size === "sm" && "px-2.5 py-1 text-caption",
              className,
            )}
          >
            <ExternalLink size={13} aria-hidden="true" />
            Open PDF
          </a>
        ) : (
          <Button
            type="button"
            variant="outline"
            size={size}
            disabled={loading}
            onClick={fetchSasUrl}
            className={cn("gap-1.5", size === "sm" && "h-7 px-2.5 text-caption", className)}
          >
            {loading ? (
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            ) : (
              <ExternalLink size={13} aria-hidden="true" />
            )}
            {loading ? "Opening…" : "Open PDF"}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size={size}
          disabled={loading}
          onClick={handleGenerate}
          className={cn("gap-1.5 text-[var(--color-foreground-subtle)]", size === "sm" && "h-7 px-2 text-caption")}
          title="Re-generate PDF"
        >
          {loading ? (
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw size={13} aria-hidden="true" />
          )}
          {loading ? "Generating…" : "Re-generate"}
        </Button>
      </div>
    );
  }

  // No PDF yet — show Generate button
  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      disabled={loading}
      onClick={handleGenerate}
      className={cn("gap-1.5", className)}
    >
      {loading ? (
        <Loader2 size={14} className="animate-spin" aria-hidden="true" />
      ) : (
        <FileText size={14} aria-hidden="true" />
      )}
      {loading ? "Generating…" : hasExisting ? "Re-generate PDF" : "Generate PDF"}
    </Button>
  );
}
