"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2, Users } from "lucide-react";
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
import { useActivateCustomer, useCustomers, useDeleteCustomer, usePermanentDeleteCustomer } from "@/lib/queries/customers";
import { cn } from "@/lib/utils";
import type { Customer, CustomerType } from "@/types/customer";

// ─── Badges ───────────────────────────────────────────────────────────────────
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

const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  REGULAR: "Regular",
  DISTRIBUTOR: "Distributor",
  RETAILER: "Retailer",
  EXPORT: "Export",
};

function CustomerTypeBadge({ type }: { type: CustomerType | null }) {
  if (!type) return <span className="text-small text-[var(--color-foreground-subtle)]">—</span>;
  return (
    <span className="inline-flex items-center rounded bg-[var(--color-info-tint)] px-2 py-0.5 text-micro font-medium text-[var(--color-info-foreground)]">
      {CUSTOMER_TYPE_LABELS[type]}
    </span>
  );
}

// ─── Row actions ──────────────────────────────────────────────────────────────
function RowActions({
  customer, onEdit, onDelete, onActivate, onPermanentDelete,
}: {
  customer: Customer;
  onEdit: () => void;
  onDelete: () => void;
  onActivate: () => void;
  onPermanentDelete: () => void;
}) {
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${customer.name}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <RoleGate roles={["ADMIN", "SALES"]}>
            <DropdownMenuItem onClick={onEdit} className="gap-2 text-small">
              <Pencil size={13} aria-hidden="true" /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {customer.isActive ? (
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
): ColumnDef<Customer>[] {
  return [
    {
      accessorKey: "name",
      header: "Customer",
      enableSorting: true,
      cell: ({ row }) => {
        const isOverLimit =
          row.original.creditLimit != null &&
          (row.original.outstandingBalance ?? 0) > row.original.creditLimit;
        return (
          <div>
            <div className="flex items-center gap-1.5">
              <p className="font-medium text-[var(--color-foreground)]">{row.original.name}</p>
              {isOverLimit && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[var(--color-danger-tint)] px-1.5 py-0.5 text-micro font-semibold text-[var(--color-danger-foreground)]">
                  <AlertTriangle size={9} aria-hidden="true" />
                  Over limit
                </span>
              )}
            </div>
            {row.original.contactPerson && (
              <p className="text-caption text-[var(--color-foreground-subtle)]">
                {row.original.contactPerson}
              </p>
            )}
          </div>
        );
      },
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
      accessorKey: "customerType",
      header: "Type",
      enableSorting: false,
      cell: ({ row }) => <CustomerTypeBadge type={row.original.customerType} />,
    },
    {
      accessorKey: "gstin",
      header: "GSTIN",
      enableSorting: false,
      meta: { mono: true, nowrap: true },
      cell: ({ row }) => (
        <span className="font-mono text-small">{row.original.gstin ?? "—"}</span>
      ),
    },
    {
      accessorKey: "paymentTerms",
      header: "Terms",
      enableSorting: true,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="text-small text-[var(--color-foreground-muted)]">
          {row.original.paymentTerms != null ? `${row.original.paymentTerms} days` : "—"}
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
          customer={row.original}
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
export default function CustomersPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteCustomer();
  const activateMutation = useActivateCustomer();
  const permanentDeleteMutation = usePermanentDeleteCustomer();

  const [{ page, limit, search, sort, sortDir }] = useTableParams();
  const [isActiveFilter, setIsActiveFilter] = useQueryState(
    "isActive",
    parseAsString.withDefault("true"),
  );
  const [typeFilter, setTypeFilter] = useQueryState(
    "customerType",
    parseAsString.withDefault("all"),
  );

  const { data, isLoading, isError, refetch } = useCustomers({
    page,
    limit,
    search: search || undefined,
    sort: sort || undefined,
    sortDir: sortDir || undefined,
    isActive: isActiveFilter === "all" ? undefined : isActiveFilter || undefined,
    customerType: typeFilter === "all" ? undefined : typeFilter || undefined,
  });

  const handleEdit = useCallback(
    (id: string) => router.push(`/customers/${id}/edit`),
    [router],
  );

  const handleDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Deactivate Customer", message: `"${name}" will be deactivated and hidden from active lists. Existing invoices and history are preserved.`, confirmLabel: "Deactivate", variant: "destructive" });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const handleActivate = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Activate Customer", message: `"${name}" will be reactivated and appear in active lists.`, confirmLabel: "Activate" });
    if (ok) activateMutation.mutate(id);
  }, [confirm, activateMutation]);

  const handlePermanentDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Permanently Delete Customer", message: `"${name}" will be permanently removed and cannot be recovered. Records with any transaction history (invoices, payments, quotations) cannot be deleted.`, confirmLabel: "Delete Permanently", variant: "destructive" });
    if (ok) permanentDeleteMutation.mutate(id);
  }, [confirm, permanentDeleteMutation]);

  const columns = useMemo(
    () => buildColumns(handleEdit, handleDelete, handleActivate, handlePermanentDelete),
    [handleEdit, handleDelete, handleActivate, handlePermanentDelete],
  );

  const customers = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const activeFilters = useMemo(() => {
    const chips: import("@/components/shared/DataTableToolbar").ActiveFilterChip[] = [];
    if (typeFilter !== "all") {
      chips.push({
        key: "customerType",
        label: "Type",
        value: CUSTOMER_TYPE_LABELS[typeFilter as CustomerType] ?? typeFilter,
        onClear: () => setTypeFilter("all"),
      });
    }
    if (isActiveFilter === "false") {
      chips.push({ key: "isActive", label: "Status", value: "Inactive", onClear: () => setIsActiveFilter("true") });
    } else if (isActiveFilter === "all") {
      chips.push({ key: "isActive", label: "Status", value: "All", onClear: () => setIsActiveFilter("true") });
    }
    return chips;
  }, [typeFilter, isActiveFilter, setTypeFilter, setIsActiveFilter]);

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={typeFilter} onValueChange={setTypeFilter}>
        <SelectTrigger className="h-8 w-[130px] text-small">
          <SelectValue placeholder="Type" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All types</SelectItem>
          <SelectItem value="REGULAR" className="text-small">Regular</SelectItem>
          <SelectItem value="DISTRIBUTOR" className="text-small">Distributor</SelectItem>
          <SelectItem value="RETAILER" className="text-small">Retailer</SelectItem>
          <SelectItem value="EXPORT" className="text-small">Export</SelectItem>
        </SelectContent>
      </Select>

      <Select value={isActiveFilter} onValueChange={setIsActiveFilter}>
        <SelectTrigger className="h-8 w-[120px] text-small">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="true" className="text-small">Active</SelectItem>
          <SelectItem value="false" className="text-small">Inactive</SelectItem>
          <SelectItem value="all" className="text-small">All</SelectItem>
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "SALES"]}>
        <Button size="sm" onClick={() => router.push("/customers/new")}>
          <Plus size={14} aria-hidden="true" />
          New Customer
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Customers" />
        <ErrorState
          description="Could not load customers. Please check your connection and try again."
          retry={refetch}
        />
      </div>
    );
  }

  const isFiltered =
    search ||
    typeFilter !== "all" ||
    (isActiveFilter !== "true" && isActiveFilter !== "all");
  const isEmpty = !isLoading && customers.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage your customer accounts, credit limits, and outstanding balances."
      />

      <DataTable
        columns={columns}
        data={customers}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search customers…"
        actions={toolbarActions}
        activeFilters={activeFilters}
        onRowClick={(row) => router.push(`/customers/${row.id}`)}
        emptyState={
          isEmpty ? (
            isFiltered ? (
              <EmptyState
                icon={Users}
                title="No customers match your filters"
                description="Try adjusting your search or clearing the filters."
                action={{
                  label: "Clear filters",
                  onClick: () => {
                    setIsActiveFilter("true");
                    setTypeFilter("all");
                  },
                }}
              />
            ) : (
              <EmptyState
                icon={Users}
                title="No customers yet"
                description="Add your first customer to start creating inquiries, quotations, and invoices."
                action={{
                  label: "+ Add Customer",
                  onClick: () => router.push("/customers/new"),
                }}
              />
            )
          ) : undefined
        }
      />
    </div>
  );
}
