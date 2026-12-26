"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bot, Download, ExternalLink, FileText, Loader2, Pencil, Trash2 } from "lucide-react";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useDocument, useDeleteDocument } from "@/lib/queries/documents";
import { formatDate, formatDateTime } from "@/lib/format";
import type { DocumentType } from "@/types/document";
import { DOCUMENT_TYPE_LABELS } from "@/types/document";
import { DocumentTypeBadge } from "../_components/DocumentTypeBadge";
import { EditDocumentModal } from "../_components/EditDocumentModal";

function formatBytes(bytes?: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: doc, isLoading, isError, refetch } = useDocument(id);
  const deleteMutation = useDeleteDocument();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !doc) return (
    <ErrorState
      description="Could not load document."
      retry={refetch}
      action={{ label: "Back to documents", onClick: () => router.push("/documents") }}
    />
  );

  const daysUntilExpiry = doc.expiresAt
    ? Math.ceil((new Date(doc.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  function handleDelete() {
    deleteMutation.mutate(id, {
      onSuccess: () => router.push("/documents"),
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={doc.name}
        description={DOCUMENT_TYPE_LABELS[doc.type as DocumentType] ?? doc.type}
        breadcrumb={[
          { label: "Documents", href: "/documents" },
          { label: doc.name },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <DocumentTypeBadge type={doc.type as DocumentType} />
            <Button
              size="sm"
              onClick={() => window.open(doc.fileUrl, "_blank", "noopener,noreferrer")}
            >
              <ExternalLink size={13} aria-hidden="true" /> Open File
            </Button>
            <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]}>
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil size={13} aria-hidden="true" /> Edit
              </Button>
            </RoleGate>
            <RoleGate roles={["ADMIN"]}>
              <Button
                size="sm"
                variant="outline"
                className="text-[var(--color-danger-foreground)] border-[var(--color-danger-tint)] hover:bg-[var(--color-danger-tint)]"
                onClick={() => setDeleteOpen(true)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending
                  ? <Loader2 size={13} className="animate-spin" />
                  : <Trash2 size={13} aria-hidden="true" />}
                Delete
              </Button>
            </RoleGate>
          </div>
        }
      />

      {/* Expiry warning */}
      {daysUntilExpiry !== null && daysUntilExpiry <= 30 && (
        <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
          daysUntilExpiry <= 0
            ? "border-[var(--color-danger-tint)] bg-[var(--color-danger-tint)]"
            : "border-[var(--color-warning-tint)] bg-[var(--color-warning-tint)]"
        }`}>
          <AlertTriangle
            size={16}
            className={`mt-0.5 shrink-0 ${daysUntilExpiry <= 0 ? "text-[var(--color-danger-foreground)]" : "text-[var(--color-warning-foreground)]"}`}
            aria-hidden="true"
          />
          <p className={`text-small ${daysUntilExpiry <= 0 ? "text-[var(--color-danger-foreground)]" : "text-[var(--color-warning-foreground)]"}`}>
            {daysUntilExpiry <= 0
              ? <span className="font-semibold">This document has expired.</span>
              : <><span className="font-semibold">Expiring in {daysUntilExpiry} days.</span> Consider renewing or replacing it.</>}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Document info */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center gap-2">
            <FileText size={15} className="text-[var(--color-foreground-muted)]" aria-hidden="true" />
            <h2 className="text-h3">Document Details</h2>
          </div>
          <div className="px-5 py-4 space-y-3">
            {[
              ["Type", <DocumentTypeBadge key="t" type={doc.type as DocumentType} />],
              ["Category", doc.category ?? "—"],
              ["File", <span key="fn" className="font-mono text-caption">{doc.mimeType ?? "—"}</span>],
              ["Size", formatBytes(doc.fileSize)],
              ["Expiry", doc.expiresAt ? formatDate(doc.expiresAt) : "No expiry set"],
              ["Uploaded", formatDateTime(doc.createdAt)],
              ["Last updated", formatDateTime(doc.updatedAt)],
            ].map(([label, value]) => (
              <div key={label as string} className="flex justify-between text-small gap-4">
                <span className="text-[var(--color-foreground-muted)] shrink-0">{label}</span>
                <span className="font-medium text-right">{value as React.ReactNode}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Linked entities + description */}
        <div className="space-y-5">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--color-border)]">
              <h2 className="text-h3">Linked To</h2>
            </div>
            <div className="px-5 py-4 space-y-3">
              {doc.supplier ? (
                <div className="flex justify-between text-small gap-4">
                  <span className="text-[var(--color-foreground-muted)]">Supplier</span>
                  <span className="font-medium">{doc.supplier.name}</span>
                </div>
              ) : doc.customer ? (
                <div className="flex justify-between text-small gap-4">
                  <span className="text-[var(--color-foreground-muted)]">Customer</span>
                  <span className="font-medium">{doc.customer.name}</span>
                </div>
              ) : doc.batch ? (
                <div className="flex justify-between text-small gap-4">
                  <span className="text-[var(--color-foreground-muted)]">Batch</span>
                  <span className="font-mono font-medium">{doc.batch.batchNumber}</span>
                </div>
              ) : (
                <p className="text-small text-[var(--color-foreground-subtle)]">Not linked to any entity.</p>
              )}

              {doc.tags && doc.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {doc.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[var(--color-surface-muted)] border border-[var(--color-border)] px-2.5 py-0.5 text-caption text-[var(--color-foreground-muted)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {doc.description && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--color-border)]">
                <h2 className="text-h3">Description</h2>
              </div>
              <div className="px-5 py-4">
                <p className="text-small text-[var(--color-foreground)] whitespace-pre-wrap">{doc.description}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* AI Parse placeholder */}
      <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)] px-5 py-6 flex items-start gap-4">
        <div className="shrink-0 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-primary-tint)] text-[var(--color-primary)]">
          <Bot size={18} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <p className="text-small font-semibold">AI Document Parser</p>
            <span className="rounded-full bg-[var(--color-warning-tint)] px-2 py-0.5 text-micro font-medium text-[var(--color-warning-foreground)]">
              Coming Soon
            </span>
          </div>
          <p className="text-small text-[var(--color-foreground-muted)]">
            Automatically extract key data from COAs, test reports, and certificates.
            Extract batch numbers, assay values, microbial limits, and expiry dates directly from PDFs.
          </p>
          <Button size="sm" variant="outline" disabled className="mt-2">
            <Bot size={13} aria-hidden="true" /> Parse Document
          </Button>
        </div>
      </div>

      {/* Modals */}
      {editOpen && (
        <EditDocumentModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          document={doc}
        />
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete document"
        message={`"${doc.name}" will be permanently deleted from storage. This cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
