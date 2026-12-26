"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Building2, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsString, useQueryState } from "nuqs";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { useTableParams } from "@/lib/nuqs";
import { useActivateSupplier, useDeleteSupplier, usePermanentDeleteSupplier, useSuppliers } from "@/lib/queries/suppliers";
import { cn } from "@/lib/utils";
import type { Supplier } from "@/types/supplier";

// ─── Active badge ─────────────────────────────────────────────────────────────
function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
        isActive
          ? "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]"
          : "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          isActive ? "bg-[var(--color-success)]" : "bg-[var(--color-neutral)]",
        )}
        aria-hidden="true"
      />
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

// ─── Row actions (3-dot menu) ─────────────────────────────────────────────────
function RowActions({
  supplier,
  onEdit,
  onDelete,
  onActivate,
  onPermanentDelete,
}: {
  supplier: Supplier;
  onEdit: () => void;
  onDelete: () => void;
  onActivate: () => void;
  onPermanentDelete: () => void;
}) {
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            aria-label={`Actions for ${supplier.name}`}
          >
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]}>
            <DropdownMenuItem onClick={onEdit} className="gap-2 text-small">
              <Pencil size={13} aria-hidden="true" /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {supplier.isActive ? (
              <DropdownMenuItem onClick={onDelete} className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]">
                <Trash2 size={13} aria-hidden="true" /> Deactivate
              </DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuItem onClick={onActivate} className="gap-2 text-small text-[var(--color-success-foreground)] focus:text-[var(--color-success-foreground)]">
                  <RotateCcw size={13} aria-hidden="true" /> Activate
                </DropdownMenuItem>
                <RoleGate roles={["ADMIN"]}>
                  <DropdownMenuItem onClick={onPermanentDelete} className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]">
                    <Trash2 size={13} aria-hidden="true" /> Delete Permanently
                  </DropdownMenuItem>
                </RoleGate>
              </>
            )}
          </RoleGate>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// ─── Column factory ───────────────────────────────────────────────────────────
function buildColumns(
  onEdit: (id: string) => void,
  onDelete: (id: string, name: string) => void,
  onActivate: (id: string, name: string) => void,
  onPermanentDelete: (id: string, name: string) => void,
): ColumnDef<Supplier>[] {
  return [
    {
      accessorKey: "name",
      header: "Supplier",
      enableSorting: true,
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-[var(--color-foreground)]">
            {row.original.name}
          </p>
          {row.original.contactPerson && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">
              {row.original.contactPerson}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "location",
      header: "Location",
      enableSorting: false,
      cell: ({ row }) => {
        const parts = [row.original.city, row.original.state].filter(Boolean);
        return (
          <span className="text-small text-[var(--color-foreground-muted)]">
            {parts.length ? parts.join(", ") : "—"}
          </span>
        );
      },
    },
    {
      accessorKey: "gstin",
      header: "GSTIN",
      enableSorting: false,
      meta: { mono: true, nowrap: true },
      cell: ({ row }) => (
        <span className="font-mono text-small">
          {row.original.gstin ?? "—"}
        </span>
      ),
    },
    {
      accessorKey: "paymentTerms",
      header: "Terms",
      enableSorting: true,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="text-small text-[var(--color-foreground-muted)]">
          {row.original.paymentTerms != null
            ? `${row.original.paymentTerms} days`
            : "—"}
        </span>
      ),
    },
    {
      accessorKey: "rating",
      header: "Rating",
      enableSorting: true,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original.rating != null ? `${row.original.rating} / 5` : "—"}
        </span>
      ),
    },
    {
      accessorKey: "isActive",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <ActiveBadge isActive={row.original.isActive} />,
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      size: 48,
      cell: ({ row }) => (
        <RowActions
          supplier={row.original}
          onEdit={() => onEdit(row.original.id)}
          onDelete={() => onDelete(row.original.id, row.original.name)}
          onActivate={() => onActivate(row.original.id, row.original.name)}
          onPermanentDelete={() => onPermanentDelete(row.original.id, row.original.name)}
        />
      ),
    },
  ];
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function SuppliersPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteSupplier();
  const activateMutation = useActivateSupplier();
  const permanentDeleteMutation = usePermanentDeleteSupplier();

  // Core URL state from DataTable (page, limit, search, sort, sortDir)
  const [{ page, limit, search, sort, sortDir }] = useTableParams();

  // Additional filter: isActive (default: show active suppliers)
  const [isActiveFilter, setIsActiveFilter] = useQueryState(
    "isActive",
    parseAsString.withDefault("true"),
  );

  const { data, isLoading, isError, refetch } = useSuppliers({
    page,
    limit,
    search: search || undefined,
    sort: sort || undefined,
    sortDir: sortDir || undefined,
    isActive: isActiveFilter === "all" ? undefined : isActiveFilter || undefined,
  });

  // Stable callbacks for column actions
  const handleEdit = useCallback(
    (id: string) => router.push(`/suppliers/${id}/edit`),
    [router],
  );

  const handleDelete = useCallback(
    async (id: string, name: string) => {
      const ok = await confirm({
        title: "Deactivate Supplier",
        message: `"${name}" will be deactivated and hidden from active lists. Existing purchase orders and history are preserved.`,
        confirmLabel: "Deactivate",
        variant: "destructive",
      });
      if (ok) deleteMutation.mutate(id);
    },
    [confirm, deleteMutation],
  );

  const handleActivate = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Activate Supplier", message: `"${name}" will be reactivated and appear in active lists.`, confirmLabel: "Activate" });
    if (ok) activateMutation.mutate(id);
  }, [confirm, activateMutation]);

  const handlePermanentDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Permanently Delete Supplier", message: `"${name}" will be permanently removed and cannot be recovered. Records with any purchase order or payment history cannot be deleted.`, confirmLabel: "Delete Permanently", variant: "destructive" });
    if (ok) permanentDeleteMutation.mutate(id);
  }, [confirm, permanentDeleteMutation]);

  const columns = useMemo(
    () => buildColumns(handleEdit, handleDelete, handleActivate, handlePermanentDelete),
    [handleEdit, handleDelete, handleActivate, handlePermanentDelete],
  );

  const suppliers = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  // ── Toolbar extras: status filter ──────────────────────────────────────────
  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select
        value={isActiveFilter}
        onValueChange={(v) => setIsActiveFilter(v)}
      >
        <SelectTrigger className="h-8 w-[120px] text-small">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="true" className="text-small">Active</SelectItem>
          <SelectItem value="false" className="text-small">Inactive</SelectItem>
          <SelectItem value="all" className="text-small">All</SelectItem>
        </SelectContent>
      </Select>

      {/* New Supplier — ADMIN, PRODUCTION, SALES */}
      <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]}>
        <Button size="sm" onClick={() => router.push("/suppliers/new")}>
          <Plus size={14} aria-hidden="true" />
          New Supplier
        </Button>
      </RoleGate>
    </div>
  );

  // ── Error state ─────────────────────────────────────────────────────────────
  const activeFilters = useMemo(() => {
    const chips: import("@/components/shared/DataTableToolbar").ActiveFilterChip[] = [];
    if (isActiveFilter === "false") {
      chips.push({ key: "isActive", label: "Status", value: "Inactive", onClear: () => setIsActiveFilter("true") });
    } else if (isActiveFilter === "all") {
      chips.push({ key: "isActive", label: "Status", value: "All", onClear: () => setIsActiveFilter("true") });
    }
    return chips;
  }, [isActiveFilter, setIsActiveFilter]);

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Suppliers" />
        <ErrorState
          description="Could not load suppliers. Please check your connection and try again."
          retry={refetch}
        />
      </div>
    );
  }

  // ── Empty state (no data at all, not filtered) ──────────────────────────────
  const isFiltered = search || (isActiveFilter !== "true" && isActiveFilter !== "all");
  const isEmpty = !isLoading && suppliers.length === 0;


  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        description="Manage your raw material suppliers and vendor relationships."
      />

      <DataTable
        columns={columns}
        data={suppliers}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search suppliers…"
        actions={toolbarActions}
        activeFilters={activeFilters}
        onRowClick={(row) => router.push(`/suppliers/${row.id}`)}
        emptyState={
          isEmpty ? (
            isFiltered ? (
              <EmptyState
                icon={Building2}
                title="No suppliers match your filters"
                description="Try adjusting your search or clearing the status filter."
                action={{
                  label: "Clear filters",
                  onClick: () => setIsActiveFilter("true"),
                }}
              />
            ) : (
              <EmptyState
                icon={Building2}
                title="No suppliers yet"
                description="Add your first supplier to start creating purchase orders and managing procurement."
                action={{
                  label: "+ Add Supplier",
                  onClick: () => router.push("/suppliers/new"),
                }}
              />
            )
          ) : undefined
        }
      />
    </div>
  );
}
