"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Copy, FlaskConical, MoreHorizontal, Plus, Trash2 } from "lucide-react";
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
import {
  useCloneFormulation, useDeleteFormulation, useFormulations,
} from "@/lib/queries/formulations";
import { cn } from "@/lib/utils";
import { FORMULATION_STATUSES, FORMULATION_CATEGORIES } from "@/schemas/formulation";
import type { Formulation, FormulationStatus } from "@/types/formulation";
import { FormulationStatusBadge, FORM_STATUS_CONFIG } from "./_components/FormulationStatusBadge";

function RowActions({
  f,
  onClone,
  onDelete,
}: { f: Formulation; onClone: () => void; onDelete: () => void }) {
  const router = useRouter();
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${f.name}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <RoleGate roles={["ADMIN", "PRODUCTION"]}>
            <DropdownMenuItem onClick={() => router.push(`/formulations/${f.id}/edit`)} className="gap-2 text-small">
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onClone} className="gap-2 text-small">
              <Copy size={13} aria-hidden="true" />
              Clone formulation
            </DropdownMenuItem>
          </RoleGate>
          <RoleGate roles={["ADMIN"]}>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onDelete}
              className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]"
            >
              <Trash2 size={13} aria-hidden="true" />
              Deactivate
            </DropdownMenuItem>
          </RoleGate>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function buildColumns(
  onClone: (id: string, name: string) => void,
  onDelete: (id: string, name: string) => void,
): ColumnDef<Formulation>[] {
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
      header: "Formulation",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small font-medium text-[var(--color-foreground)]">{row.original.name}</p>
          {row.original.category && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">{row.original.category}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <FormulationStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "version",
      header: "Ver.",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">v{row.original.version}</span>
      ),
    },
    {
      id: "ingredients",
      header: "Ingredients",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original._count?.ingredients ?? 0}
        </span>
      ),
    },
    {
      id: "batches",
      header: "Batches",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original._count?.batchRecords ?? 0}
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
          f={row.original}
          onClone={() => onClone(row.original.id, row.original.name)}
          onDelete={() => onDelete(row.original.id, row.original.name)}
        />
      ),
    },
  ];
}

export default function FormulationsPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteFormulation();
  const cloneMutation = useCloneFormulation();

  const [{ page, limit, search }] = useTableParams();
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));
  const [categoryFilter, setCategoryFilter] = useQueryState("category", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = useFormulations({
    page, limit,
    search: search || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    category: categoryFilter === "all" ? undefined : categoryFilter,
  });

  const handleClone = useCallback(async (id: string, name: string) => {
    const ok = await confirm({
      title: "Clone Formulation",
      message: `A copy of "${name}" will be created as a new DRAFT with all its ingredients. You can edit it independently.`,
      confirmLabel: "Clone",
    });
    if (ok) {
      const cloned = await cloneMutation.mutateAsync(id);
      router.push(`/formulations/${cloned.id}`);
    }
  }, [confirm, cloneMutation, router]);

  const handleDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({
      title: "Deactivate Formulation",
      message: `"${name}" will be deactivated. Existing batches will not be affected.`,
      confirmLabel: "Deactivate",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const columns = useMemo(() => buildColumns(handleClone, handleDelete), [handleClone, handleDelete]);
  const formulations = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[130px] text-small">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All statuses</SelectItem>
          {FORMULATION_STATUSES.map((s) => (
            <SelectItem key={s} value={s} className="text-small">
              <span className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", FORM_STATUS_CONFIG[s as FormulationStatus]?.dot)} />
                {FORM_STATUS_CONFIG[s as FormulationStatus]?.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={categoryFilter} onValueChange={setCategoryFilter}>
        <SelectTrigger className="h-8 w-[140px] text-small">
          <SelectValue placeholder="All categories" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All categories</SelectItem>
          {FORMULATION_CATEGORIES.map((c) => (
            <SelectItem key={c} value={c} className="text-small">{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        <Button size="sm" onClick={() => router.push("/formulations/new")}>
          <Plus size={14} aria-hidden="true" /> New Formulation
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Formulations" />
      <ErrorState description="Could not load formulations." retry={refetch} />
    </div>
  );

  const isFiltered = search || statusFilter !== "all" || categoryFilter !== "all";
  const isEmpty = !isLoading && formulations.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Formulations"
        description="Manage product formulations and their ingredient compositions."
      />
      <DataTable
        columns={columns}
        data={formulations}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search formulations…"
        actions={toolbarActions}
        activeFilters={[
          ...(statusFilter !== "all" ? [{
            key: "status",
            label: "Status",
            value: FORM_STATUS_CONFIG[statusFilter as FormulationStatus]?.label ?? statusFilter,
            onClear: () => setStatusFilter("all"),
          }] : []),
          ...(categoryFilter !== "all" ? [{
            key: "category",
            label: "Category",
            value: categoryFilter,
            onClear: () => setCategoryFilter("all"),
          }] : []),
        ]}
        onRowClick={(row) => router.push(`/formulations/${row.id}`)}
        emptyState={
          isEmpty ? (
            isFiltered ? (
              <EmptyState
                icon={FlaskConical}
                title="No formulations match your filters"
                description="Try clearing the status or category filter."
                action={{ label: "Clear filters", onClick: () => { setStatusFilter("all"); setCategoryFilter("all"); } }}
              />
            ) : (
              <EmptyState
                icon={FlaskConical}
                title="No formulations yet"
                description="Create your first formulation to define the ingredient composition for a product."
                action={{ label: "+ New Formulation", onClick: () => router.push("/formulations/new") }}
              />
            )
          ) : undefined
        }
      />
    </div>
  );
}
