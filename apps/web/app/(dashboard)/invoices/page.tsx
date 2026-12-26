"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { FileText, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsString, useQueryState } from "nuqs";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { useTableParams } from "@/lib/nuqs";
import { useDeleteInvoice, useInvoices } from "@/lib/queries/invoices";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { INVOICE_STATUSES } from "@/schemas/invoice";
import type { Invoice, InvoiceStatus } from "@/types/invoice";
import { InvoiceStatusBadge, INV_STATUS_CONFIG } from "./_components/InvoiceStatusBadge";

function RowActions({ inv, onDelete }: { inv: Invoice; onDelete: () => void }) {
  const router = useRouter();
  const canEdit = inv.status === "DRAFT";

  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            aria-label={`Actions for ${inv.invoiceNumber}`}
          >
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <RoleGate roles={["ADMIN", "SALES"]}>
            <DropdownMenuItem
              onClick={() => router.push(`/invoices/${inv.id}/edit`)}
              disabled={!canEdit}
              className={cn("gap-2 text-small", !canEdit && "opacity-50")}
            >
              Edit
              {!canEdit && <span className="ml-auto text-caption text-[var(--color-foreground-subtle)]">Locked</span>}
            </DropdownMenuItem>
          </RoleGate>
          <RoleGate roles={["ADMIN"]}>
            <DropdownMenuItem
              onClick={onDelete}
              disabled={!canEdit}
              className={cn(
                "gap-2 text-small",
                canEdit
                  ? "text-[var(--color-danger)] focus:text-[var(--color-danger)]"
                  : "opacity-50",
              )}
            >
              <Trash2 size={13} aria-hidden="true" />
              {canEdit ? "Delete" : "Cannot delete"}
            </DropdownMenuItem>
          </RoleGate>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function buildColumns(
  onDelete: (id: string, num: string, status: InvoiceStatus) => void,
): ColumnDef<Invoice>[] {
  return [
    {
      accessorKey: "invoiceNumber",
      header: "Invoice #",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium">{row.original.invoiceNumber}</span>
      ),
    },
    {
      accessorKey: "customer",
      header: "Customer",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small font-medium text-[var(--color-foreground)]">
            {row.original.customer.name}
          </p>
          {row.original.customer.city && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">
              {row.original.customer.city}
            </p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <InvoiceStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "invoiceDate",
      header: "Invoice date",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small">{formatDate(row.original.invoiceDate)}</span>
      ),
    },
    {
      accessorKey: "dueDate",
      header: "Due date",
      enableSorting: false,
      cell: ({ row }) => {
        const isOverdue =
          !!row.original.dueDate &&
          new Date(row.original.dueDate) < new Date() &&
          row.original.status === "FINALIZED" &&
          row.original.paidAmount < row.original.totalAmount;
        return (
          <span className={cn("text-small", isOverdue && "font-medium text-[var(--color-danger)]")}>
            {formatDate(row.original.dueDate)}
            {isOverdue && " · Overdue"}
          </span>
        );
      },
    },
    {
      id: "items",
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
      accessorKey: "totalAmount",
      header: "Total",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium text-[var(--color-foreground)]">
          {formatINR(row.original.totalAmount)}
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
        <RowActions
          inv={row.original}
          onDelete={() => onDelete(row.original.id, row.original.invoiceNumber, row.original.status)}
        />
      ),
    },
  ];
}

export default function InvoicesPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteInvoice();

  const [{ page, limit, search }] = useTableParams();
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = useInvoices({
    page,
    limit,
    search: search || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  });

  const handleDelete = useCallback(
    async (id: string, num: string, status: InvoiceStatus) => {
      if (status !== "DRAFT") return;
      const ok = await confirm({
        title: "Delete Invoice",
        message: `"${num}" will be permanently deleted. Only DRAFT invoices can be deleted.`,
        confirmLabel: "Delete",
        variant: "destructive",
      });
      if (ok) deleteMutation.mutate(id);
    },
    [confirm, deleteMutation],
  );

  const columns = useMemo(() => buildColumns(handleDelete), [handleDelete]);
  const invoices = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[140px] text-small">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All statuses</SelectItem>
          {INVOICE_STATUSES.map((s) => (
            <SelectItem key={s} value={s} className="text-small">
              <span className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", INV_STATUS_CONFIG[s as InvoiceStatus]?.dot)} />
                {INV_STATUS_CONFIG[s as InvoiceStatus]?.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "SALES"]}>
        <Button size="sm" onClick={() => router.push("/invoices/new")}>
          <Plus size={14} aria-hidden="true" /> New Invoice
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Invoices" />
      <ErrorState description="Could not load invoices." retry={refetch} />
    </div>
  );

  const isFiltered = search || statusFilter !== "all";
  const isEmpty = !isLoading && invoices.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="Create and manage GST-compliant tax invoices."
      />
      <DataTable
        columns={columns}
        data={invoices}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search by invoice #, customer, or GSTIN…"
        actions={toolbarActions}
        activeFilters={[
          ...(statusFilter !== "all" ? [{
            key: "status",
            label: "Status",
            value: INV_STATUS_CONFIG[statusFilter as InvoiceStatus]?.label ?? statusFilter,
            onClear: () => setStatusFilter("all"),
          }] : []),
        ]}
        onRowClick={(row) => router.push(`/invoices/${row.id}`)}
        emptyState={
          isEmpty ? (
            isFiltered ? (
              <EmptyState
                icon={FileText}
                title="No invoices match your filters"
                description="Try clearing the status filter."
                action={{ label: "Clear filter", onClick: () => setStatusFilter("all") }}
              />
            ) : (
              <EmptyState
                icon={FileText}
                title="No invoices yet"
                description="Create your first invoice to start billing customers."
                action={{ label: "+ New Invoice", onClick: () => router.push("/invoices/new") }}
              />
            )
          ) : undefined
        }
      />
    </div>
  );
}
