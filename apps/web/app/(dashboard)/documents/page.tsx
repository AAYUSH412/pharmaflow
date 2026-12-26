"use client";

import { useCallback, useMemo, useState } from "react";
import { useNow } from "@/hooks/useNow";
import { useRouter } from "next/navigation";
import { AlertTriangle, ExternalLink, FileText, MoreHorizontal, Pencil, Trash2, Upload } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsString, useQueryState } from "nuqs";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { useTableParams } from "@/lib/nuqs";
import { useDocuments, useDeleteDocument } from "@/lib/queries/documents";
import { api } from "@/lib/axios";
import { formatDate } from "@/lib/format";
import type { ApiResponse } from "@/types/api";
import type { DocumentRecord, DocumentType } from "@/types/document";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/types/document";
import { DocumentTypeBadge } from "./_components/DocumentTypeBadge";
import { UploadDocumentModal } from "./_components/UploadDocumentModal";
import { EditDocumentModal } from "./_components/EditDocumentModal";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ExpiryCell({ expiresAt }: { expiresAt?: string | null }) {
  const now = useNow();
  if (!expiresAt) return <span className="text-[var(--color-foreground-subtle)]">—</span>;
  const days = Math.ceil((new Date(expiresAt).getTime() - now) / (1000 * 60 * 60 * 24));
  const label = formatDate(expiresAt);
  if (days <= 0) {
    return (
      <span className="inline-flex items-center gap-1 text-caption font-medium text-[var(--color-danger-foreground)]">
        <AlertTriangle size={11} aria-hidden="true" />
        {label} (expired)
      </span>
    );
  }
  if (days <= 30) {
    return (
      <span className="inline-flex items-center gap-1 text-caption font-medium text-[var(--color-warning-foreground)]">
        <AlertTriangle size={11} aria-hidden="true" />
        {label} ({days}d)
      </span>
    );
  }
  return <span className="text-small">{label}</span>;
}

function RowActions({
  doc,
  onEdit,
  onDelete,
}: {
  doc: DocumentRecord;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${doc.name}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            onClick={() => openDocumentSas(doc.id)}
            className="gap-2 text-small"
          >
            <ExternalLink size={13} aria-hidden="true" />
            Open File
          </DropdownMenuItem>
          <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]}>
            <DropdownMenuItem onClick={onEdit} className="gap-2 text-small">
              <Pencil size={13} aria-hidden="true" />
              Edit Metadata
            </DropdownMenuItem>
          </RoleGate>
          <RoleGate roles={["ADMIN"]}>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onDelete}
              className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]"
            >
              <Trash2 size={13} aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          </RoleGate>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function buildColumns(
  onEdit: (doc: DocumentRecord) => void,
  onDelete: (id: string, name: string) => void,
): ColumnDef<DocumentRecord>[] {
  return [
    {
      id: "name",
      header: "Document",
      enableSorting: false,
      cell: ({ row }) => {
        const doc = row.original;
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="shrink-0 flex h-7 w-7 items-center justify-center rounded-md bg-[var(--color-surface-muted)] text-[var(--color-foreground-muted)]">
              <FileText size={14} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-small font-medium truncate max-w-[260px]">{doc.name}</p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "type",
      header: "Type",
      enableSorting: false,
      cell: ({ row }) => <DocumentTypeBadge type={row.original.type as DocumentType} />,
    },
    {
      id: "linked",
      header: "Linked to",
      enableSorting: false,
      cell: ({ row }) => {
        const doc = row.original;
        if (doc.supplier) return <span className="text-small text-[var(--color-foreground-muted)]">{doc.supplier.name}</span>;
        if (doc.customer) return <span className="text-small text-[var(--color-foreground-muted)]">{doc.customer.name}</span>;
        if (doc.batch) return (
          <span className="text-small font-mono text-[var(--color-foreground-muted)]">{doc.batch.batchNumber}</span>
        );
        return <span className="text-caption text-[var(--color-foreground-subtle)]">—</span>;
      },
    },
    {
      accessorKey: "expiresAt",
      header: "Expiry",
      enableSorting: false,
      cell: ({ row }) => <ExpiryCell expiresAt={row.original.expiresAt} />,
    },
    {
      accessorKey: "createdAt",
      header: "Uploaded",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small text-[var(--color-foreground-muted)]">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      accessorKey: "fileSize",
      header: "Size",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original.fileSize ? formatBytes(row.original.fileSize) : "—"}
        </span>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      cell: ({ row }) => (
        <RowActions
          doc={row.original}
          onEdit={() => onEdit(row.original)}
          onDelete={() => onDelete(row.original.id, row.original.name)}
        />
      ),
    },
  ];
}

async function openDocumentSas(id: string) {
  const res = await api.get<ApiResponse<DocumentRecord>>(`/documents/${id}`);
  const sasUrl = res.data.data?.fileUrl;
  if (sasUrl) window.open(sasUrl, "_blank", "noopener,noreferrer");
}

export default function DocumentsPage() {
  const router = useRouter();
  const [{ page, limit, search }] = useTableParams();
  const [typeFilter, setTypeFilter] = useQueryState("type", parseAsString.withDefault("all"));
  const now = useNow();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [editDoc, setEditDoc] = useState<DocumentRecord | null>(null);

  const { data, isLoading, isError, refetch } = useDocuments({
    page, limit,
    search: search || undefined,
    type: typeFilter === "all" ? undefined : typeFilter,
  });

  const deleteMutation = useDeleteDocument();
  const confirm = useConfirm();

  const handleDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({
      title: "Delete document",
      message: `"${name}" will be permanently deleted from storage. This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const columns = useMemo(() => buildColumns(setEditDoc, handleDelete), [handleDelete]);
  const docs = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const isFiltered = search || typeFilter !== "all";

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={typeFilter} onValueChange={setTypeFilter}>
        <SelectTrigger className="h-8 w-[160px] text-small">
          <SelectValue placeholder="All types" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All types</SelectItem>
          {DOCUMENT_TYPES.map((t) => (
            <SelectItem key={t} value={t} className="text-small">{DOCUMENT_TYPE_LABELS[t]}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]}>
        <Button size="sm" onClick={() => setUploadOpen(true)}>
          <Upload size={14} aria-hidden="true" /> Upload
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Documents" />
      <ErrorState description="Could not load documents." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        description="Vault for COAs, test reports, certificates, and all supporting files."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/documents/expiring")}
            className={cn(
              "gap-1.5",
              docs.some((d) => {
                if (!d.expiresAt) return false;
                const days = Math.ceil((new Date(d.expiresAt).getTime() - now) / (1000 * 60 * 60 * 24));
                return days <= 30;
              }) ? "text-[var(--color-warning-foreground)] border-[var(--color-warning-tint)]" : "",
            )}
          >
            <AlertTriangle size={13} aria-hidden="true" />
            Expiring Soon
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={docs}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search by title or description…"
        actions={toolbarActions}
        onRowClick={(row) => openDocumentSas(row.id)}
        emptyState={
          !isLoading && docs.length === 0 ? (
            isFiltered ? (
              <EmptyState
                icon={FileText}
                title="No documents match your filters"
                description="Try clearing the type filter or search."
                action={{ label: "Clear filter", onClick: () => setTypeFilter("all") }}
              />
            ) : (
              <EmptyState
                icon={FileText}
                title="No documents yet"
                description="Upload COAs, test reports, certificates, and other files to keep them organised."
                action={{ label: "Upload Document", onClick: () => setUploadOpen(true) }}
              />
            )
          ) : undefined
        }
      />

      <UploadDocumentModal open={uploadOpen} onClose={() => setUploadOpen(false)} />
      {editDoc && (
        <EditDocumentModal
          open={!!editDoc}
          onClose={() => setEditDoc(null)}
          document={editDoc}
        />
      )}
    </div>
  );
}
