"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ExternalLink, FileText, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsInteger, useQueryState } from "nuqs";
import { cn } from "@/lib/utils";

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
import { useExpiringDocuments, useDeleteDocument } from "@/lib/queries/documents";
import { formatDate } from "@/lib/format";
import type { DocumentRecord, DocumentType } from "@/types/document";
import { DocumentTypeBadge } from "../_components/DocumentTypeBadge";
import { EditDocumentModal } from "../_components/EditDocumentModal";

const DAY_OPTIONS = [7, 14, 30, 60, 90];

function SeverityBadge({ days }: { days: number }) {
  if (days <= 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-danger)]" aria-hidden="true" />
        Expired
      </span>
    );
  }
  if (days <= 7) {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-danger)]" aria-hidden="true" />
        Critical · {days}d
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-warning)]" aria-hidden="true" />
      Expiring · {days}d
    </span>
  );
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
            onClick={() => window.open(doc.fileUrl, "_blank", "noopener,noreferrer")}
            className="gap-2 text-small"
          >
            <ExternalLink size={13} aria-hidden="true" />
            Open File
          </DropdownMenuItem>
          <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]}>
            <DropdownMenuItem onClick={onEdit} className="gap-2 text-small">
              <Pencil size={13} aria-hidden="true" />
              Edit / Renew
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
              <p className="text-small font-medium truncate max-w-[220px]">{doc.name}</p>
              {doc.supplier && (
                <p className="text-caption text-[var(--color-foreground-subtle)] truncate">{doc.supplier.name}</p>
              )}
              {doc.customer && (
                <p className="text-caption text-[var(--color-foreground-subtle)] truncate">{doc.customer.name}</p>
              )}
              {doc.batch && (
                <p className="text-caption font-mono text-[var(--color-foreground-subtle)] truncate">{doc.batch.batchNumber}</p>
              )}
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
      id: "severity",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => {
        const days = row.original.daysUntilExpiry ?? 0;
        return <SeverityBadge days={days} />;
      },
    },
    {
      accessorKey: "expiresAt",
      header: "Expires",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small font-medium">
          {row.original.expiresAt ? formatDate(row.original.expiresAt) : "—"}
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

export default function ExpiringDocumentsPage() {
  const router = useRouter();
  const [days, setDays] = useQueryState("days", parseAsInteger.withDefault(30));
  const [editDoc, setEditDoc] = useState<DocumentRecord | null>(null);

  const { data, isLoading, isError, refetch } = useExpiringDocuments(days);
  const deleteMutation = useDeleteDocument();
  const confirm = useConfirm();

  async function handleDelete(id: string, name: string) {
    const ok = await confirm({
      title: "Delete document",
      message: `"${name}" will be permanently deleted from storage. This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(id);
  }

  const columns = useMemo(() => buildColumns(setEditDoc, handleDelete), []);
  const docs = data?.data ?? [];
  const total = data?.meta?.count ?? docs.length;

  const toolbarActions = (
    <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
      <SelectTrigger className="h-8 w-[140px] text-small">
        <SelectValue placeholder="Expiring in…" />
      </SelectTrigger>
      <SelectContent>
        {DAY_OPTIONS.map((d) => (
          <SelectItem key={d} value={String(d)} className="text-small">
            Within {d} days
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader
        title="Expiring Documents"
        breadcrumb={[{ label: "Documents", href: "/documents" }, { label: "Expiring" }]}
      />
      <ErrorState description="Could not load expiring documents." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expiring Documents"
        description="Documents that are expiring or have already expired."
        breadcrumb={[{ label: "Documents", href: "/documents" }, { label: "Expiring" }]}
        actions={
          <Button variant="outline" size="sm" onClick={() => router.push("/documents")}>
            All Documents
          </Button>
        }
      />

      {/* Alert banner if any expired */}
      {docs.some((d) => (d.daysUntilExpiry ?? 0) <= 0) && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-danger-tint)] bg-[var(--color-danger-tint)] px-4 py-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-danger-foreground)]" aria-hidden="true" />
          <p className="text-small text-[var(--color-danger-foreground)]">
            <span className="font-semibold">
              {docs.filter((d) => (d.daysUntilExpiry ?? 0) <= 0).length} document(s) have already expired.
            </span>{" "}
            Update their expiry dates or replace them.
          </p>
        </div>
      )}

      <DataTable
        columns={columns}
        data={docs}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search expiring documents…"
        actions={toolbarActions}
        onRowClick={(row) => window.open(row.fileUrl, "_blank", "noopener,noreferrer")}
        emptyState={
          !isLoading && docs.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={`No documents expiring within ${days} days`}
              description="All documents are valid. Try increasing the time window."
              action={{ label: "View all documents", onClick: () => router.push("/documents") }}
            />
          ) : undefined
        }
      />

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
