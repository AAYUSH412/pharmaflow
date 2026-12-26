"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, PackageSearch, Plus, Trash2 } from "lucide-react";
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
import { useDeletePurchaseOrder, usePurchaseOrders } from "@/lib/queries/purchase-orders";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PO_STATUSES } from "@/schemas/purchase-order";
import type { PurchaseOrder, POStatus } from "@/types/purchase-order";
import { POStatusBadge, PO_STATUS_CONFIG } from "./_components/POStatusBadge";

function RowActions({ po, onDelete }: { po: PurchaseOrder; onDelete: () => void }) {
  const router = useRouter();
  const canEdit = po.status === "DRAFT";

  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost" size="sm"
            className="h-7 w-7 p-0"
            aria-label={`Actions for ${po.poNumber}`}
          >
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <RoleGate roles={["ADMIN", "SALES"]}>
            <DropdownMenuItem
              onClick={(e) => { e.stopPropagation(); router.push(`/purchase-orders/${po.id}/edit`); }}
              disabled={!canEdit}
              className={cn("gap-2 text-small", !canEdit && "opacity-50")}
            >
              Edit
              {!canEdit && <span className="ml-auto text-caption text-[var(--color-foreground-subtle)]">Locked</span>}
            </DropdownMenuItem>
          </RoleGate>
          <RoleGate roles={["ADMIN"]}>
            <DropdownMenuItem
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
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
  onDelete: (id: string, num: string, status: POStatus) => void,
): ColumnDef<PurchaseOrder>[] {
  return [
    {
      accessorKey: "poNumber",
      header: "PO #",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium">{row.original.poNumber}</span>
      ),
    },
    {
      accessorKey: "supplier",
      header: "Supplier",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small font-medium text-[var(--color-foreground)]">
            {row.original.supplier.name}
          </p>
          {row.original.supplier.contactPerson && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">
              {row.original.supplier.contactPerson}
            </p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <POStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "orderDate",
      header: "Order date",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small">{formatDate(row.original.orderDate)}</span>
      ),
    },
    {
      accessorKey: "expectedDate",
      header: "Expected",
      enableSorting: false,
      cell: ({ row }) => {
        if (!row.original.expectedDate) return <span className="text-caption text-[var(--color-foreground-subtle)]">—</span>;
        const isLate =
          new Date(row.original.expectedDate) < new Date() &&
          !["COMPLETED", "CANCELLED"].includes(row.original.status);
        return (
          <span className={cn("text-small", isLate && "font-medium text-[var(--color-danger)]")}>
            {formatDate(row.original.expectedDate)}
            {isLate && " · Late"}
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
          {row.original.items?.length ?? 0}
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
          {row.original.totalValue != null ? formatINR(row.original.totalValue) : "—"}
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
          po={row.original}
          onDelete={() => onDelete(row.original.id, row.original.poNumber, row.original.status)}
        />
      ),
    },
  ];
}

export default function PurchaseOrdersPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeletePurchaseOrder();

  const [{ page, limit, search }] = useTableParams();
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = usePurchaseOrders({
    page, limit,
    search: search || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  });

  const handleDelete = useCallback(
    async (id: string, num: string, status: POStatus) => {
      if (status !== "DRAFT") return;
      const ok = await confirm({
        title: "Delete Purchase Order",
        message: `"${num}" will be permanently deleted. Only DRAFT purchase orders can be deleted.`,
        confirmLabel: "Delete",
        variant: "destructive",
      });
      if (ok) deleteMutation.mutate(id);
    },
    [confirm, deleteMutation],
  );

  const columns = useMemo(() => buildColumns(handleDelete), [handleDelete]);
  const orders = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[155px] text-small">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All statuses</SelectItem>
          {PO_STATUSES.map((s) => (
            <SelectItem key={s} value={s} className="text-small">
              <span className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", PO_STATUS_CONFIG[s as POStatus]?.dot)} />
                {PO_STATUS_CONFIG[s as POStatus]?.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "SALES"]}>
        <Button size="sm" onClick={() => router.push("/purchase-orders/new")}>
          <Plus size={14} aria-hidden="true" /> New PO
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Purchase Orders" />
      <ErrorState description="Could not load purchase orders." retry={refetch} />
    </div>
  );

  const isFiltered = search || statusFilter !== "all";
  const isEmpty = !isLoading && orders.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Orders"
        description="Manage procurement from suppliers."
      />
      <DataTable
        columns={columns}
        data={orders}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search by PO #, supplier, or contact…"
        actions={toolbarActions}
        activeFilters={[
          ...(statusFilter !== "all" ? [{
            key: "status",
            label: "Status",
            value: PO_STATUS_CONFIG[statusFilter as POStatus]?.label ?? statusFilter,
            onClear: () => setStatusFilter("all"),
          }] : []),
        ]}
        onRowClick={(row) => router.push(`/purchase-orders/${row.id}`)}
        emptyState={
          isEmpty ? (
            isFiltered ? (
              <EmptyState
                icon={PackageSearch}
                title="No purchase orders match your filters"
                description="Try clearing the status filter."
                action={{ label: "Clear filter", onClick: () => setStatusFilter("all") }}
              />
            ) : (
              <EmptyState
                icon={PackageSearch}
                title="No purchase orders yet"
                description="Create your first PO to start procuring raw materials from suppliers."
                action={{ label: "+ New PO", onClick: () => router.push("/purchase-orders/new") }}
              />
            )
          ) : undefined
        }
      />
    </div>
  );
}
