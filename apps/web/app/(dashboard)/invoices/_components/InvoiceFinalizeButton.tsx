"use client";

import { useState } from "react";
import { Loader2, FileText } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatINR } from "@/lib/format";
import type { ApiResponse } from "@/types/api";

interface InvoiceFinalizeButtonProps {
  invoiceId: string;
  invoiceNumber: string;
  totalAmount: number;
  onFinalized: () => void;
}

export function InvoiceFinalizeButton({
  invoiceId, invoiceNumber, totalAmount, onFinalized,
}: InvoiceFinalizeButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);

    const toastId = toast.loading(
      "Generating PDF & finalizing invoice… This may take a moment.",
      { duration: Infinity }
    );

    try {
      // Single call: generate + get SAS URL (backend does it all)
      const res = await api.post<ApiResponse<{ url: string; blobName: string }>>(
        `/invoices/${invoiceId}/generate-pdf`
      );

      const url = res.data.data?.url;
      if (!url) {
        toast.error("Invoice finalized but PDF URL could not be retrieved. Use Download PDF to access it.", { id: toastId });
        setOpen(false);
        return;
      }

      onFinalized(); // refresh invoice detail — status now FINALIZED

      const opened = window.open(url, "_blank", "noopener,noreferrer");
      toast.success("Invoice finalized.", {
        id: toastId,
        duration: 20_000,
        action: { label: "Open PDF", onClick: () => window.open(url, "_blank", "noopener,noreferrer") },
        cancel: {
          label: "Close",
          onClick: () => toast.dismiss(toastId),
        },
        description: opened
          ? "PDF opened in a new tab."
          : "Click 'Open PDF' — popup was blocked by your browser.",
      });
      setOpen(false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data?.message ??
        (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data?.error ??
        "Failed to generate PDF. Please try again.";
      toast.error(msg, { id: toastId });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="gap-1.5">
        <FileText size={14} aria-hidden="true" />
        Generate &amp; Finalize
      </Button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-h2">Generate PDF &amp; Finalize</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p className="text-small text-[var(--color-foreground-muted)]">
                  This will permanently finalize{" "}
                  <span className="font-medium font-mono text-[var(--color-foreground)]">{invoiceNumber}</span>.
                  Once finalized, it cannot be edited or deleted.
                </p>
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3">
                  <p className="text-caption text-[var(--color-foreground-subtle)] mb-1">Invoice total</p>
                  <p className="font-mono text-h2 font-semibold text-[var(--color-foreground)]">
                    {formatINR(totalAmount)}
                  </p>
                </div>
                <p className="text-caption text-[var(--color-foreground-subtle)]">
                  The PDF will open automatically after generation.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              disabled={loading}
              className="gap-1.5"
            >
              {loading && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
              Generate &amp; Finalize
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
