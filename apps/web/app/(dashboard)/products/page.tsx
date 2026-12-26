"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Package, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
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
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { useTableParams } from "@/lib/nuqs";
import { useActivateProduct, useDeleteProduct, usePermanentDeleteProduct, useProductBrands, useProducts } from "@/lib/queries/products";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DOSAGE_FORMS } from "@/lib/constants";
import type { Product } from "@/types/product";

const DOSAGE_LABELS: Record<string, string> = {
  TABLET: "Tablet", CAPSULE: "Capsule", SOFTGEL: "Softgel", SYRUP: "Syrup",
  DROPS: "Drops", POWDER: "Powder", EFFERVESCENT: "Effervescent",
  GUMMY: "Gummy", PROTEIN_SUPPLEMENT: "Protein Supplement", OTHER: "Other",
};

function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
      isActive ? "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]"
               : "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", isActive ? "bg-[var(--color-success)]" : "bg-[var(--color-neutral)]")} aria-hidden="true" />
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

function RowActions({
  product, onEdit, onDelete, onActivate, onPermanentDelete,
}: {
  product: Product;
  onEdit: () => void;
  onDelete: () => void;
  onActivate: () => void;
  onPermanentDelete: () => void;
}) {
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${product.name}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <RoleGate roles={["ADMIN", "PRODUCTION"]}>
            <DropdownMenuItem onClick={onEdit} className="gap-2 text-small">
              <Pencil size={13} aria-hidden="true" /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {product.isActive ? (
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
  onEdit: (id: string) => void,
  onDelete: (id: string, name: string) => void,
  onActivate: (id: string, name: string) => void,
  onPermanentDelete: (id: string, name: string) => void,
): ColumnDef<Product>[] {
  return [
    {
      accessorKey: "name",
      header: "Product",
      enableSorting: true,
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-[var(--color-foreground)]">{row.original.name}</p>
          {row.original.brandName && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">{row.original.brandName}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "code",
      header: "Code",
      enableSorting: false,
      cell: ({ row }) => <span className="font-mono text-small">{row.original.code}</span>,
    },
    {
      accessorKey: "dosageForm",
      header: "Form",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small text-[var(--color-foreground-muted)]">
          {row.original.dosageForm ? DOSAGE_LABELS[row.original.dosageForm] ?? row.original.dosageForm : "—"}
        </span>
      ),
    },
    {
      accessorKey: "therapeuticCategory",
      header: "Category",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-small text-[var(--color-foreground-muted)]">
          {row.original.therapeuticCategory ?? "—"}
        </span>
      ),
    },
    {
      accessorKey: "sellingPrice",
      header: "Price",
      enableSorting: true,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original.sellingPrice > 0 ? formatINR(row.original.sellingPrice) : "—"}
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
          product={row.original}
          onEdit={() => onEdit(row.original.id)}
          onDelete={() => onDelete(row.original.id, row.original.name)}
          onActivate={() => onActivate(row.original.id, row.original.name)}
          onPermanentDelete={() => onPermanentDelete(row.original.id, row.original.name)}
        />
      ),
    },
  ];
}

export default function ProductsPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteProduct();
  const activateMutation = useActivateProduct();
  const permanentDeleteMutation = usePermanentDeleteProduct();

  const [{ page, limit, search, sort, sortDir }] = useTableParams();
  const [dosageFilter, setDosageFilter] = useQueryState("dosageForm", parseAsString.withDefault("all"));
  const [brandFilter, setBrandFilter] = useQueryState("brandName", parseAsString.withDefault("all"));
  const [isActiveFilter, setIsActiveFilter] = useQueryState("isActive", parseAsString.withDefault("true"));

  const { data: brandsData } = useProductBrands();
  const brandOptions = brandsData ?? [];

  const { data, isLoading, isError, refetch } = useProducts({
    page, limit,
    search: search || undefined,
    sort: sort || undefined,
    sortDir: sortDir || undefined,
    dosageForm: dosageFilter === "all" ? undefined : dosageFilter || undefined,
    brandName: brandFilter === "all" ? undefined : brandFilter || undefined,
    isActive: isActiveFilter === "all" ? undefined : isActiveFilter || undefined,
  });

  const handleEdit = useCallback((id: string) => router.push(`/products/${id}/edit`), [router]);
  const handleDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Deactivate Product", message: `"${name}" will be deactivated. Existing inquiries and invoices are preserved.`, confirmLabel: "Deactivate", variant: "destructive" });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const handleActivate = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Activate Product", message: `"${name}" will be reactivated and appear in active lists.`, confirmLabel: "Activate" });
    if (ok) activateMutation.mutate(id);
  }, [confirm, activateMutation]);

  const handlePermanentDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({ title: "Permanently Delete Product", message: `"${name}" will be permanently removed and cannot be recovered. Records with any invoice, quotation, or inquiry history cannot be deleted.`, confirmLabel: "Delete Permanently", variant: "destructive" });
    if (ok) permanentDeleteMutation.mutate(id);
  }, [confirm, permanentDeleteMutation]);

  const columns = useMemo(() => buildColumns(handleEdit, handleDelete, handleActivate, handlePermanentDelete), [handleEdit, handleDelete, handleActivate, handlePermanentDelete]);
  const products = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={dosageFilter} onValueChange={setDosageFilter}>
        <SelectTrigger className="h-8 w-[130px] text-small"><SelectValue placeholder="Dosage form" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All forms</SelectItem>
          {DOSAGE_FORMS.map((f) => (
            <SelectItem key={f} value={f} className="text-small">{DOSAGE_LABELS[f] ?? f}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {brandOptions.length > 0 && (
        <Select value={brandFilter} onValueChange={setBrandFilter}>
          <SelectTrigger className="h-8 w-[130px] text-small"><SelectValue placeholder="Brand" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-small">All brands</SelectItem>
            {brandOptions.map((b) => (
              <SelectItem key={b} value={b} className="text-small">{b}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Select value={isActiveFilter} onValueChange={setIsActiveFilter}>
        <SelectTrigger className="h-8 w-[110px] text-small"><SelectValue placeholder="Status" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="true" className="text-small">Active</SelectItem>
          <SelectItem value="false" className="text-small">Inactive</SelectItem>
          <SelectItem value="all" className="text-small">All</SelectItem>
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        <Button size="sm" onClick={() => router.push("/products/new")}>
          <Plus size={14} aria-hidden="true" /> New Product
        </Button>
      </RoleGate>
    </div>
  );

  const activeFilters = useMemo(() => {
    const chips: import("@/components/shared/DataTableToolbar").ActiveFilterChip[] = [];
    if (dosageFilter !== "all") {
      chips.push({ key: "dosageForm", label: "Form", value: DOSAGE_LABELS[dosageFilter] ?? dosageFilter, onClear: () => setDosageFilter("all") });
    }
    if (brandFilter !== "all") {
      chips.push({ key: "brandName", label: "Brand", value: brandFilter, onClear: () => setBrandFilter("all") });
    }
    if (isActiveFilter === "false") {
      chips.push({ key: "isActive", label: "Status", value: "Inactive", onClear: () => setIsActiveFilter("true") });
    } else if (isActiveFilter === "all") {
      chips.push({ key: "isActive", label: "Status", value: "All", onClear: () => setIsActiveFilter("true") });
    }
    return chips;
  }, [dosageFilter, brandFilter, isActiveFilter, setDosageFilter, setBrandFilter, setIsActiveFilter]);

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Products" />
      <ErrorState description="Could not load products." retry={refetch} />
    </div>
  );

  const isFiltered = search || dosageFilter !== "all" || brandFilter !== "all" || (isActiveFilter !== "true" && isActiveFilter !== "all");
  const isEmpty = !isLoading && products.length === 0;


  return (
    <div className="space-y-6">
      <PageHeader title="Products" description="Manage your finished goods and product catalog." />
      <DataTable
        columns={columns} data={products} total={total} isLoading={isLoading}
        searchPlaceholder="Search products…" actions={toolbarActions} activeFilters={activeFilters}
        onRowClick={(row) => router.push(`/products/${row.id}`)}
        emptyState={isEmpty ? (
          isFiltered ? (
            <EmptyState icon={Package} title="No products match your filters" description="Try adjusting your search or clearing the filters."
              action={{ label: "Clear filters", onClick: () => { setDosageFilter("all"); setBrandFilter("all"); setIsActiveFilter("true"); } }} />
          ) : (
            <EmptyState icon={Package} title="No products yet" description="Add your first product to start creating quotations and invoices."
              action={{ label: "+ Add Product", onClick: () => router.push("/products/new") }} />
          )
        ) : undefined}
      />
    </div>
  );
}
