"use client";

import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, FlaskConical } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";

import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { DataTable } from "@/components/shared/DataTable";
import { Button } from "@/components/ui/button";
import { useLowStockMaterials } from "@/lib/queries/raw-materials";
import { formatINR } from "@/lib/format";
import type { RawMaterial } from "@/types/raw-material";
import { StockBar } from "../_components/StockBar";

function buildColumns(): ColumnDef<RawMaterial>[] {
  return [
    {
      accessorKey: "code",
      header: "Code",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">{row.original.code}</span>
      ),
    },
    {
      accessorKey: "name",
      header: "Material",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small font-medium">{row.original.name}</p>
          {row.original.category && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">{row.original.category}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "supplier",
      header: "Supplier",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small text-[var(--color-foreground-muted)]">
          {row.original.supplier?.name ?? "—"}
        </span>
      ),
    },
    {
      id: "stock",
      header: "Stock level",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="w-44">
          <StockBar material={row.original} />
        </div>
      ),
    },
    {
      id: "shortage",
      header: "Shortage",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => {
        const m = row.original;
        if (!m.minStockLevel) return <span className="text-small text-[var(--color-foreground-subtle)]">—</span>;
        const shortage = m.minStockLevel - m.currentStock;
        return (
          <span className="font-mono text-small font-medium text-[var(--color-danger)]">
            {shortage.toFixed(1)} {m.unit} needed
          </span>
        );
      },
    },
    {
      accessorKey: "unitPrice",
      header: "Unit price",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small">
          {row.original.unitPrice != null ? `${formatINR(row.original.unitPrice)}/${row.original.unit}` : "—"}
        </span>
      ),
    },
  ];
}

export default function LowStockPage() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useLowStockMaterials();

  const materials = (data?.data ?? []) as RawMaterial[];
  const columns = useMemo(() => buildColumns(), []);

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Low Stock Alerts" />
      <ErrorState description="Could not load low stock materials." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Low Stock Alerts"
        description={
          !isLoading && materials.length > 0
            ? `${materials.length} material${materials.length !== 1 ? "s" : ""} below minimum stock level.`
            : "All materials are adequately stocked."
        }
        breadcrumb={[
          { label: "Raw Materials", href: "/raw-materials" },
          { label: "Low Stock" },
        ]}
        actions={
          <Button variant="outline" size="sm" onClick={() => router.push("/raw-materials")}>
            <ArrowLeft size={13} aria-hidden="true" />
            Back to catalog
          </Button>
        }
      />

      {/* Alert banner */}
      {!isLoading && materials.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-danger-tint)] bg-[var(--color-danger-tint)] px-4 py-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-danger-foreground)]" aria-hidden="true" />
          <div>
            <p className="text-small font-semibold text-[var(--color-danger-foreground)]">
              {materials.length} material{materials.length !== 1 ? "s" : ""} below minimum stock
            </p>
            <p className="text-caption text-[var(--color-danger-foreground)] mt-0.5">
              Create purchase orders to replenish these materials before production is affected.
            </p>
          </div>
        </div>
      )}

      <DataTable
        columns={columns}
        data={materials}
        total={materials.length}
        isLoading={isLoading}
        searchPlaceholder="Filter materials…"
        onRowClick={(row) => router.push(`/raw-materials/${row.id}`)}
        emptyState={
          !isLoading && materials.length === 0 ? (
            <EmptyState
              icon={FlaskConical}
              title="All materials adequately stocked"
              description="No materials are currently below their minimum stock level."
              action={{ label: "View catalog", onClick: () => router.push("/raw-materials") }}
            />
          ) : undefined
        }
      />
    </div>
  );
}
