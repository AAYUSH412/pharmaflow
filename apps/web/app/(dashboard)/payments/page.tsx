"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Plus, Trash2, Wallet } from "lucide-react";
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
import { useDeletePayment, usePayments } from "@/lib/queries/payments";
import { formatDate, formatINR } from "@/lib/format";
import type { Payment } from "@/types/payment";
import { PaymentTypeBadge, PaymentMethodBadge } from "./_components/PaymentBadge";

const TYPE_OPTIONS = [
  { value: "all",     label: "All types" },
  { value: "RECEIPT", label: "Receipts (from customers)" },
  { value: "PAYMENT", label: "Payments (to suppliers)" },
];

function RowActions({ payment, onDelete }: { payment: Payment; onDelete: () => void }) {
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${payment.paymentNumber}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-36">
          <RoleGate roles={["ADMIN", "ACCOUNTS"]}>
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

function buildColumns(onDelete: (id: string, num: string) => void): ColumnDef<Payment>[] {
  return [
    {
      accessorKey: "paymentNumber",
      header: "Payment #",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium">{row.original.paymentNumber}</span>
      ),
    },
    {
      accessorKey: "type",
      header: "Type",
      enableSorting: false,
      cell: ({ row }) => <PaymentTypeBadge type={row.original.type} />,
    },
    {
      id: "entity",
      header: "Party",
      enableSorting: false,
      cell: ({ row }) => {
        const name = row.original.customer?.name ?? row.original.supplier?.name;
        return <span className="text-small font-medium">{name ?? "—"}</span>;
      },
    },
    {
      id: "linked",
      header: "Linked to",
      enableSorting: false,
      cell: ({ row }) => {
        if (row.original.invoice) {
          return (
            <span className="font-mono text-small text-[var(--color-foreground-muted)]">
              {row.original.invoice.invoiceNumber}
            </span>
          );
        }
        if (row.original.purchaseOrder) {
          return (
            <span className="font-mono text-small text-[var(--color-foreground-muted)]">
              {row.original.purchaseOrder.poNumber}
            </span>
          );
        }
        return <span className="text-small text-[var(--color-foreground-subtle)]">—</span>;
      },
    },
    {
      accessorKey: "paymentMethod",
      header: "Method",
      enableSorting: false,
      cell: ({ row }) => <PaymentMethodBadge method={row.original.paymentMethod} />,
    },
    {
      accessorKey: "paymentDate",
      header: "Date",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small">{formatDate(row.original.paymentDate)}</span>
      ),
    },
    {
      accessorKey: "amount",
      header: "Amount",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium">{formatINR(row.original.amount)}</span>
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
          payment={row.original}
          onDelete={() => onDelete(row.original.id, row.original.paymentNumber)}
        />
      ),
    },
  ];
}

export default function PaymentsPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeletePayment();

  const [{ page, limit, search }] = useTableParams();
  const [typeFilter, setTypeFilter] = useQueryState("type", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = usePayments({
    page, limit,
    type: typeFilter === "all" ? undefined : typeFilter,
    search: search || undefined,
  });

  const handleDelete = useCallback(async (id: string, num: string) => {
    const ok = await confirm({
      title: "Delete Payment",
      message: `"${num}" will be permanently deleted and the linked invoice/PO balance will be reversed.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const columns = useMemo(() => buildColumns(handleDelete), [handleDelete]);
  const payments = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={typeFilter} onValueChange={setTypeFilter}>
        <SelectTrigger className="h-8 w-[180px] text-small">
          <SelectValue placeholder="All types" />
        </SelectTrigger>
        <SelectContent>
          {TYPE_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value} className="text-small">{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <RoleGate roles={["ADMIN", "ACCOUNTS"]}>
        <Button size="sm" onClick={() => router.push("/payments/new")}>
          <Plus size={14} aria-hidden="true" /> Record Payment
        </Button>
      </RoleGate>
    </div>
  );

  const activeFilters = useMemo(() => {
    const chips: import("@/components/shared/DataTableToolbar").ActiveFilterChip[] = [];
    if (typeFilter !== "all") {
      const label = TYPE_OPTIONS.find((o) => o.value === typeFilter)?.label ?? typeFilter;
      chips.push({ key: "type", label: "Type", value: label, onClear: () => setTypeFilter("all") });
    }
    return chips;
  }, [typeFilter, setTypeFilter]);

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Payments" />
      <ErrorState description="Could not load payments." retry={refetch} />
    </div>
  );

  const isFiltered = typeFilter !== "all";
  const isEmpty = !isLoading && payments.length === 0;


  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Record and track customer receipts and supplier payments."
      />
      <DataTable
        columns={columns}
        data={payments}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search payments…"
        actions={toolbarActions}
        activeFilters={activeFilters}
        onRowClick={(row) => router.push(`/payments/${row.id}`)}
        emptyState={
          isEmpty ? (
            isFiltered ? (
              <EmptyState
                icon={Wallet}
                title="No payments match your filters"
                description="Try clearing the type filter."
                action={{ label: "Clear filter", onClick: () => setTypeFilter("all") }}
              />
            ) : (
              <EmptyState
                icon={Wallet}
                title="No payments recorded yet"
                description="Record your first receipt from a customer or payment to a supplier."
                action={{ label: "+ Record Payment", onClick: () => router.push("/payments/new") }}
              />
            )
          ) : undefined
        }
      />
    </div>
  );
}
