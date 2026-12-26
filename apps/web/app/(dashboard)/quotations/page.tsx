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
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { useTableParams } from "@/lib/nuqs";
import { useDeleteQuotation, useQuotations } from "@/lib/queries/quotations";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { QUOTATION_STATUSES } from "@/schemas/quotation";
import type { Quotation, QuotationStatus } from "@/types/quotation";
import { QuotationStatusBadge, QUOT_STATUS_CONFIG } from "./_components/QuotationStatusBadge";

function RowActions({ q, onDelete }: { q: Quotation; onDelete: () => void }) {
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${q.quotationNumber}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <RoleGate roles={["ADMIN", "SALES"]}>
            <DropdownMenuItem
              onClick={onDelete}
              disabled={q.status !== "DRAFT"}
              className={cn(
                "gap-2 text-small",
                q.status === "DRAFT"
                  ? "text-[var(--color-danger)] focus:text-[var(--color-danger)]"
                  : "opacity-50",
              )}
            >
              <Trash2 size={13} aria-hidden="true" />
              {q.status !== "DRAFT" ? "Cannot delete" : "Delete"}
            </DropdownMenuItem>
          </RoleGate>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function buildColumns(onDelete: (id: string, num: string, status: QuotationStatus) => void): ColumnDef<Quotation>[] {
  return [
    {
      accessorKey: "quotationNumber",
      header: "Quotation #",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium">{row.original.quotationNumber}</span>
      ),
    },
    {
      accessorKey: "customer",
      header: "Customer",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small font-medium text-[var(--color-foreground)]">{row.original.customer.name}</p>
          {row.original.customer.city && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">{row.original.customer.city}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <QuotationStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "validUntil",
      header: "Valid until",
      enableSorting: false,
      cell: ({ row }) => {
        const isExpired = new Date(row.original.validUntil) < new Date() && row.original.status === "DRAFT";
        return (
          <span className={cn("text-small", isExpired && "text-[var(--color-danger)]")}>
            {formatDate(row.original.validUntil)}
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
      accessorKey: "totalValue",
      header: "Total",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium text-[var(--color-foreground)]">
          {formatINR(row.original.totalValue)}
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
          q={row.original}
          onDelete={() => onDelete(row.original.id, row.original.quotationNumber, row.original.status)}
        />
      ),
    },
  ];
}

export default function QuotationsPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteQuotation();

  const [{ page, limit, search }] = useTableParams();
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = useQuotations({
    page, limit,
    search: search || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  });

  const handleDelete = useCallback(async (id: string, num: string, status: QuotationStatus) => {
    if (status !== "DRAFT") return;
    const ok = await confirm({
      title: "Delete Quotation",
      message: `"${num}" will be permanently deleted. Only DRAFT quotations can be deleted.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const columns = useMemo(() => buildColumns(handleDelete), [handleDelete]);
  const quotations = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[130px] text-small"><SelectValue placeholder="All statuses" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All statuses</SelectItem>
          {QUOTATION_STATUSES.map((s) => (
            <SelectItem key={s} value={s} className="text-small">
              <span className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", QUOT_STATUS_CONFIG[s as QuotationStatus]?.dot)} />
                {QUOT_STATUS_CONFIG[s as QuotationStatus]?.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "SALES"]}>
        <Button size="sm" onClick={() => router.push("/quotations/new")}>
          <Plus size={14} aria-hidden="true" /> New Quotation
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Quotations" />
      <ErrorState description="Could not load quotations." retry={refetch} />
    </div>
  );

  const isFiltered = search || statusFilter !== "all";
  const isEmpty = !isLoading && quotations.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Quotations" description="Create and send quotations to customers." />
      <DataTable
        columns={columns} data={quotations} total={total} isLoading={isLoading}
        searchPlaceholder="Search quotations…" actions={toolbarActions}
        activeFilters={[
          ...(statusFilter !== "all" ? [{
            key: "status",
            label: "Status",
            value: QUOT_STATUS_CONFIG[statusFilter as QuotationStatus]?.label ?? statusFilter,
            onClear: () => setStatusFilter("all"),
          }] : []),
        ]}
        onRowClick={(row) => router.push(`/quotations/${row.id}`)}
        emptyState={isEmpty ? (
          isFiltered ? (
            <EmptyState icon={FileText} title="No quotations match your filters"
              description="Try clearing the status filter."
              action={{ label: "Clear filter", onClick: () => setStatusFilter("all") }} />
          ) : (
            <EmptyState icon={FileText} title="No quotations yet"
              description="Create your first quotation to start the sales process."
              action={{ label: "+ New Quotation", onClick: () => router.push("/quotations/new") }} />
          )
        ) : undefined}
      />
    </div>
  );
}
