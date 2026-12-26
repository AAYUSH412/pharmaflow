"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus } from "lucide-react";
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
import { usePackagingApprovals } from "@/lib/queries/packaging";
import { formatDate } from "@/lib/format";
import type { PackagingApproval, PackagingStatus } from "@/types/packaging";
import { PackagingStatusBadge, PACKAGING_STATUS_CONFIG } from "./_components/PackagingStatusBadge";
import { CreatePackagingModal } from "./_components/CreatePackagingModal";
import { cn } from "@/lib/utils";

const PACKAGING_STATUSES: PackagingStatus[] = [
  "DRAFT", "ARTWORK_SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "FINAL_APPROVED",
];

function buildColumns(): ColumnDef<PackagingApproval>[] {
  return [
    {
      id: "batch",
      header: "Batch",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small font-mono font-medium">{row.original.batch.batchNumber}</p>
          <p className="text-caption text-[var(--color-foreground-subtle)]">
            {row.original.batch.formulation.name}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <PackagingStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "version",
      header: "Version",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original.version ?? "—"}
        </span>
      ),
    },
    {
      id: "files",
      header: "Files",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original._count?.files ?? 0}
        </span>
      ),
    },
    {
      accessorKey: "updatedAt",
      header: "Last updated",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small text-[var(--color-foreground-muted)]">
          {formatDate(row.original.updatedAt)}
        </span>
      ),
    },
  ];
}

export default function PackagingPage() {
  const router = useRouter();
  const [{ page, limit, search }] = useTableParams();
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isError, refetch } = usePackagingApprovals({
    page, limit,
    search: search || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  });

  const columns = useMemo(() => buildColumns(), []);
  const items = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const isFiltered = search || statusFilter !== "all";

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[165px] text-small">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All statuses</SelectItem>
          {PACKAGING_STATUSES.map((s) => (
            <SelectItem key={s} value={s} className="text-small">
              <span className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", PACKAGING_STATUS_CONFIG[s]?.dot)} />
                {PACKAGING_STATUS_CONFIG[s]?.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus size={14} aria-hidden="true" /> New Record
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Packaging" />
      <ErrorState description="Could not load packaging records." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Packaging Approvals"
        description="Track artwork versions and approvals from draft through final sign-off."
      />

      <DataTable
        columns={columns}
        data={items}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search by batch #, artwork, or notes…"
        actions={toolbarActions}
        activeFilters={[
          ...(statusFilter !== "all" ? [{
            key: "status",
            label: "Status",
            value: PACKAGING_STATUS_CONFIG[statusFilter as PackagingStatus]?.label ?? statusFilter,
            onClear: () => setStatusFilter("all"),
          }] : []),
        ]}
        onRowClick={(row) => router.push(`/packaging/${row.id}`)}
        emptyState={
          !isLoading && items.length === 0 ? (
            isFiltered ? (
              <EmptyState
                icon={Package}
                title="No records match your filters"
                description="Try clearing the status filter."
                action={{ label: "Clear filter", onClick: () => setStatusFilter("all") }}
              />
            ) : (
              <EmptyState
                icon={Package}
                title="No packaging records yet"
                description="Create a packaging record for a batch to start the artwork approval workflow."
                action={{ label: "+ New Record", onClick: () => setCreateOpen(true) }}
              />
            )
          ) : undefined
        }
      />

      <CreatePackagingModal
        open={createOpen}
        onClose={(newId) => {
          setCreateOpen(false);
          if (newId) router.push(`/packaging/${newId}`);
        }}
      />
    </div>
  );
}
