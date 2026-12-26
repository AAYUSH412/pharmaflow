"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Plus } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsString, useQueryState } from "nuqs";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useTableParams } from "@/lib/nuqs";
import { useBatches } from "@/lib/queries/batches";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BatchRecord, BatchStatus } from "@/types/batch";
import { BatchStatusBadge, BATCH_STATUS_CONFIG, QCStatusBadge } from "./_components/BatchStatusBadge";

const BATCH_STATUSES: BatchStatus[] = [
  "PLANNED", "IN_PROGRESS", "QC_PENDING", "QC_APPROVED", "COMPLETED", "REJECTED", "CANCELLED",
];

function buildColumns(): ColumnDef<BatchRecord>[] {
  return [
    {
      accessorKey: "batchNumber",
      header: "Batch #",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small font-medium">{row.original.batchNumber}</span>
      ),
    },
    {
      id: "formulation",
      header: "Formulation",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small font-medium">{row.original.formulation.name}</p>
          <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">
            {row.original.formulation.code}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <BatchStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "qcStatus",
      header: "QC",
      enableSorting: false,
      cell: ({ row }) => {
        const qc = row.original.qcStatus;
        if (qc === "PENDING") return <span className="text-caption text-[var(--color-foreground-subtle)]">—</span>;
        return <QCStatusBadge status={qc} />;
      },
    },
    {
      accessorKey: "plannedQty",
      header: "Planned Qty",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small">{row.original.plannedQty.toLocaleString()}</span>
      ),
    },
    {
      accessorKey: "startDate",
      header: "Start date",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small">{formatDate(row.original.startDate)}</span>
      ),
    },
    {
      accessorKey: "endDate",
      header: "End date",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small">
          {row.original.endDate ? formatDate(row.original.endDate) : "—"}
        </span>
      ),
    },
  ];
}

export default function BatchesPage() {
  const router = useRouter();
  const [{ page, limit, search }] = useTableParams();
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = useBatches({
    page, limit,
    search: search || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  });

  const columns = useMemo(() => buildColumns(), []);
  const batches = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[145px] text-small">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All statuses</SelectItem>
          {BATCH_STATUSES.map((s) => (
            <SelectItem key={s} value={s} className="text-small">
              <span className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", BATCH_STATUS_CONFIG[s]?.dot)} />
                {BATCH_STATUS_CONFIG[s]?.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        <Button size="sm" onClick={() => router.push("/batches/new")}>
          <Plus size={14} aria-hidden="true" /> New Batch
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Batches" />
      <ErrorState description="Could not load batches." retry={refetch} />
    </div>
  );

  const isFiltered = search || statusFilter !== "all";
  const isEmpty = !isLoading && batches.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batches"
        description="Track production batch records from planning through QC and completion."
      />
      <DataTable
        columns={columns}
        data={batches}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search batches…"
        actions={toolbarActions}
        activeFilters={[
          ...(statusFilter !== "all" ? [{
            key: "status",
            label: "Status",
            value: BATCH_STATUS_CONFIG[statusFilter as BatchStatus]?.label ?? statusFilter,
            onClear: () => setStatusFilter("all"),
          }] : []),
        ]}
        onRowClick={(row) => router.push(`/batches/${row.id}`)}
        emptyState={
          isEmpty ? (
            isFiltered ? (
              <EmptyState
                icon={FlaskConical}
                title="No batches match your filters"
                description="Try clearing the status filter."
                action={{ label: "Clear filter", onClick: () => setStatusFilter("all") }}
              />
            ) : (
              <EmptyState
                icon={FlaskConical}
                title="No batches yet"
                description="Create your first batch to start tracking production. Requires an approved formulation."
                action={{ label: "+ New Batch", onClick: () => router.push("/batches/new") }}
              />
            )
          ) : undefined
        }
      />
    </div>
  );
}
