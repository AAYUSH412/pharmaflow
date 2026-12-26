"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, FlaskConical, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsString, useQueryState } from "nuqs";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { useTableParams } from "@/lib/nuqs";
import { useActivateRawMaterial, useDeleteRawMaterial, usePermanentDeleteRawMaterial, useRawMaterials } from "@/lib/queries/raw-materials";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { stockStatus } from "@/types/raw-material";
import type { RawMaterial } from "@/types/raw-material";
import { StockBar, StockStatusBadge } from "./_components/StockBar";

const RM_CATEGORIES = [
  "API", "Excipient", "Filler", "Binder", "Disintegrant", "Lubricant",
  "Coating Material", "Capsule Shell", "Packaging Material", "Solvent",
  "Preservative", "Flavour", "Colour", "Other",
];

function RowActions({
  m, onDelete, onActivate, onPermanentDelete,
}: {
  m: RawMaterial;
  onDelete: () => void;
  onActivate: () => void;
  onPermanentDelete: () => void;
}) {
  const router = useRouter();
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${m.name}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <RoleGate roles={["ADMIN", "PRODUCTION"]}>
            <DropdownMenuItem onClick={() => router.push(`/raw-materials/${m.id}/edit`)} className="gap-2 text-small">
              <Pencil size={13} aria-hidden="true" /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {m.isActive ? (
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

function buildColumns(
  onDelete: (id: string, name: string) => void,
  onActivate: (id: string, name: string) => void,
  onPermanentDelete: (id: string, name: string) => void,
): ColumnDef<RawMaterial>[] {
  return [
    {
      accessorKey: "name",
      header: "Material",
      enableSorting: false,
      cell: ({ row }) => {
        const m = row.original;
        return (
          <div>
            <div className="flex items-center gap-2">
              <p className="text-small font-medium text-[var(--color-foreground)]">{m.name}</p>
              <StockStatusBadge material={m} />
            </div>
            <p className="text-caption text-[var(--color-foreground-muted)] font-mono">{m.code}</p>
            {(m.category || m.supplier?.name) && (
              <p className="text-caption text-[var(--color-foreground-subtle)]">
                {[m.category, m.supplier?.name].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: "stock",
      header: "Stock level",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="w-40">
          <StockBar material={row.original} />
        </div>
      ),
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
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      size: 48,
      cell: ({ row }) => (
        <RowActions
          m={row.original}
          onDelete={() => onDelete(row.original.id, row.original.name)}
          onActivate={() => onActivate(row.original.id, row.original.name)}
          onPermanentDelete={() => onPermanentDelete(row.original.id, row.original.name)}
        />
      ),
    },
  ];
}

export default function RawMaterialsPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteRawMaterial();
  const activateMutation = useActivateRawMaterial();
  const permanentDeleteMutation = usePermanentDeleteRawMaterial();

  const [{ page, limit, search }] = useTableParams();
  const [categoryFilter, setCategoryFilter] = useQueryState("category", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = useRawMaterials({
    page, limit,
    search: search || undefined,
    category: categoryFilter === "all" ? undefined : categoryFilter,
  });

  const handleDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({
      title: "Deactivate Material",
      message: `"${name}" will be deactivated and hidden from lists. It can be re-activated if needed.`,
      confirmLabel: "Deactivate",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const handleActivate = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Activate Material", message: `"${name}" will be reactivated and appear in active lists.`, confirmLabel: "Activate" });
    if (ok) activateMutation.mutate(id);
  }, [confirm, activateMutation]);

  const handlePermanentDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Permanently Delete Material", message: `"${name}" will be permanently removed and cannot be recovered. Records with any batch, purchase order, or stock movement history cannot be deleted.`, confirmLabel: "Delete Permanently", variant: "destructive" });
    if (ok) permanentDeleteMutation.mutate(id);
  }, [confirm, permanentDeleteMutation]);

  const columns = useMemo(() => buildColumns(handleDelete, handleActivate, handlePermanentDelete), [handleDelete, handleActivate, handlePermanentDelete]);
  const materials = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  // Low-stock count for alert banner
  const lowCount = materials.filter((m) => stockStatus(m) === "low").length;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={categoryFilter} onValueChange={setCategoryFilter}>
        <SelectTrigger className="h-8 w-[160px] text-small">
          <SelectValue placeholder="All categories" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All categories</SelectItem>
          {RM_CATEGORIES.map((c) => (
            <SelectItem key={c} value={c} className="text-small">{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        <Button size="sm" onClick={() => router.push("/raw-materials/new")}>
          <Plus size={14} aria-hidden="true" /> Add Material
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Raw Materials" />
      <ErrorState description="Could not load raw materials." retry={refetch} />
    </div>
  );

  const isFiltered = search || categoryFilter !== "all";
  const isEmpty = !isLoading && materials.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Raw Materials"
        description="Manage your raw material catalog and stock levels."
        actions={
          <RoleGate roles={["ADMIN", "PRODUCTION"]}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/raw-materials/low-stock")}
              className={cn(lowCount > 0 && "border-[var(--color-danger)] text-[var(--color-danger)]")} 
            >
              <AlertTriangle size={14} aria-hidden="true" />
              Low Stock
              {lowCount > 0 && (
                <span className="ml-1 rounded-full bg-[var(--color-danger)] text-white px-1.5 text-micro">
                  {lowCount}
                </span>
              )}
            </Button>
          </RoleGate>
        }
      />

      <DataTable
        columns={columns}
        data={materials}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search materials…"
        actions={toolbarActions}
        activeFilters={[
          ...(categoryFilter !== "all" ? [{
            key: "category",
            label: "Category",
            value: categoryFilter,
            onClear: () => setCategoryFilter("all"),
          }] : []),
        ]}
        onRowClick={(row) => router.push(`/raw-materials/${row.id}`)}
        emptyState={
          isEmpty ? (
            isFiltered ? (
              <EmptyState
                icon={FlaskConical}
                title="No materials match your filters"
                description="Try clearing the category filter."
                action={{ label: "Clear filter", onClick: () => setCategoryFilter("all") }}
              />
            ) : (
              <EmptyState
                icon={FlaskConical}
                title="No raw materials yet"
                description="Add your first raw material to start tracking inventory for production."
                action={{ label: "+ Add Material", onClick: () => router.push("/raw-materials/new") }}
              />
            )
          ) : undefined
        }
      />
    </div>
  );
}
