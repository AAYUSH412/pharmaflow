"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { LayoutList, Kanban, MessageSquare, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsString, useQueryState } from "nuqs";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { useTableParams } from "@/lib/nuqs";
import { useDeleteInquiry, useInquiries } from "@/lib/queries/inquiries";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { INQUIRY_STATUSES } from "@/schemas/inquiry";
import type { Inquiry, InquiryStatus } from "@/types/inquiry";
import { InquiryStatusBadge, STATUS_CONFIG } from "./_components/InquiryStatusBadge";
import { KanbanView } from "./_components/KanbanView";

const STATUS_LABEL: Record<InquiryStatus, string> = {
  NEW: "New", CONTACTED: "Contacted", QUOTATION_SENT: "Quoted",
  NEGOTIATING: "Negotiating", CONFIRMED: "Confirmed",
  CLOSED_WON: "Closed Won", CLOSED_LOST: "Closed Lost",
};

function RowActions({ inquiry, onDelete }: { inquiry: Inquiry; onDelete: () => void }) {
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${inquiry.inquiryNumber}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <RoleGate roles={["ADMIN"]}>
            <DropdownMenuItem
              onClick={onDelete}
              disabled={["CONFIRMED", "CLOSED_WON", "CLOSED_LOST"].includes(inquiry.status)}
              className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]"
            >
              <Trash2 size={13} aria-hidden="true" /> Delete
            </DropdownMenuItem>
          </RoleGate>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function buildColumns(onDelete: (id: string, num: string, status: InquiryStatus) => void): ColumnDef<Inquiry>[] {
  return [
    {
      accessorKey: "inquiryNumber",
      header: "Inquiry #",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium">{row.original.inquiryNumber}</span>
      ),
    },
    {
      accessorKey: "customer",
      header: "Customer",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small font-medium text-[var(--color-foreground)]">{row.original.customer.name}</p>
          {row.original.customer.contactPerson && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">{row.original.customer.contactPerson}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "subject",
      header: "Subject",
      enableSorting: false,
      cell: ({ row }) => (
        <p className="max-w-[280px] truncate text-small text-[var(--color-foreground)]">{row.original.subject}</p>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <InquiryStatusBadge status={row.original.status} />,
    },
    {
      id: "counts",
      header: "Items",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original._count?.items ?? 0}
        </span>
      ),
    },
    {
      accessorKey: "updatedAt",
      header: "Last updated",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-caption text-[var(--color-foreground-subtle)]">
          {formatRelative(row.original.updatedAt)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      size: 48,
      cell: ({ row }) => (
        <RowActions inquiry={row.original} onDelete={() => onDelete(row.original.id, row.original.inquiryNumber, row.original.status)} />
      ),
    },
  ];
}

export default function InquiriesPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteInquiry();

  const [{ page, limit, search }] = useTableParams();
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));
  const [view, setView] = useQueryState("view", parseAsString.withDefault("list"));

  // Kanban needs all records; list uses pagination
  const isKanban = view === "kanban";
  const { data, isLoading, isError, refetch } = useInquiries({
    status: statusFilter === "all" ? undefined : statusFilter,
    page: isKanban ? 1 : page,
    limit: isKanban ? 100 : limit,
    search: search || undefined,
  });

  const handleDelete = useCallback(async (id: string, num: string, status: InquiryStatus) => {
    if (["CONFIRMED", "CLOSED_WON", "CLOSED_LOST"].includes(status)) return;
    const ok = await confirm({
      title: "Delete Inquiry",
      message: `"${num}" will be permanently deleted. This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const columns = useMemo(() => buildColumns(handleDelete), [handleDelete]);
  const inquiries = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      {/* Status filter */}
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[140px] text-small"><SelectValue placeholder="All statuses" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All statuses</SelectItem>
          {INQUIRY_STATUSES.map((s) => (
            <SelectItem key={s} value={s} className="text-small">
              <span className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_CONFIG[s as InquiryStatus]?.dot)} />
                {STATUS_LABEL[s as InquiryStatus]}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* View toggle */}
      <div className="flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5">
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-7 w-7 p-0", !isKanban && "bg-[var(--color-surface-muted)]")}
          onClick={() => setView("list")}
          aria-label="List view"
          aria-pressed={!isKanban}
        >
          <LayoutList size={14} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-7 w-7 p-0", isKanban && "bg-[var(--color-surface-muted)]")}
          onClick={() => setView("kanban")}
          aria-label="Kanban view"
          aria-pressed={isKanban}
        >
          <Kanban size={14} aria-hidden="true" />
        </Button>
      </div>

      <RoleGate roles={["ADMIN", "SALES"]}>
        <Button size="sm" onClick={() => router.push("/inquiries/new")}>
          <Plus size={14} aria-hidden="true" /> New Inquiry
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Inquiries" />
      <ErrorState description="Could not load inquiries." retry={refetch} />
    </div>
  );

  const isEmpty = !isLoading && inquiries.length === 0;
  const isFiltered = statusFilter !== "all";

  return (
    <div className="space-y-6">
      <PageHeader title="Inquiries" description="Track customer inquiries through your sales pipeline." />

      {isKanban ? (
        <>
          {/* Kanban toolbar */}
          <div className="flex items-center justify-between">
            <p className="text-small text-[var(--color-foreground-muted)]">
              {total} total inquiry{total !== 1 ? "s" : ""}
              {isFiltered && ` · filtered by ${STATUS_LABEL[statusFilter as InquiryStatus]}`}
            </p>
            {toolbarActions}
          </div>
          <KanbanView inquiries={inquiries} isLoading={isLoading} />
        </>
      ) : (
        <DataTable
          columns={columns}
          data={inquiries}
          total={total}
          isLoading={isLoading}
          actions={toolbarActions}
          activeFilters={[
            ...(statusFilter !== "all" ? [{
              key: "status",
              label: "Status",
              value: STATUS_LABEL[statusFilter as InquiryStatus] ?? statusFilter,
              onClear: () => setStatusFilter("all"),
            }] : []),
          ]}
          onRowClick={(row) => router.push(`/inquiries/${row.id}`)}
          emptyState={isEmpty ? (
            isFiltered ? (
              <EmptyState icon={MessageSquare} title="No inquiries match your filters"
                description="Try clearing the status filter."
                action={{ label: "Clear filter", onClick: () => setStatusFilter("all") }} />
            ) : (
              <EmptyState icon={MessageSquare} title="No inquiries yet"
                description="Create your first inquiry to start tracking your sales pipeline."
                action={{ label: "+ New Inquiry", onClick: () => router.push("/inquiries/new") }} />
            )
          ) : undefined}
        />
      )}
    </div>
  );
}
