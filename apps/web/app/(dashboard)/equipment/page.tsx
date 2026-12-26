"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Plus, Trash2, Wrench } from "lucide-react";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/hooks/useConfirm";
import { useTableParams } from "@/lib/nuqs";
import {
  useCreateEquipment, useDeleteEquipment, useEquipmentList, useUpdateEquipment,
} from "@/lib/queries/equipment";
import { cn } from "@/lib/utils";
import { EQUIPMENT_TYPES } from "@/schemas/equipment";
import type { Equipment, EquipmentStatus } from "@/types/equipment";
import { EquipmentFormModal } from "./_components/EquipmentFormModal";
import type { EquipmentFormValues } from "@/schemas/equipment";

const TYPE_LABELS: Record<string, string> = {
  TABLET_PRESS: "Tablet Press", CAPSULE_FILLING: "Capsule Filling",
  COATING_MACHINE: "Coating Machine", GRANULATOR: "Granulator",
  BLENDER: "Blender", SOFTGEL_MACHINE: "Softgel Machine",
  LIQUID_FILLING: "Liquid Filling", STRIP_PACKING: "Strip Packing",
  BLISTER_PACKING: "Blister Packing", ANALYTICAL_BALANCE: "Analytical Balance",
  PH_METER: "pH Meter", HPLC: "HPLC", OTHER: "Other",
};

const STATUS_CONFIG: Record<EquipmentStatus, { label: string; className: string }> = {
  OPERATIONAL: { label: "Operational", className: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]" },
  UNDER_MAINTENANCE: { label: "Maintenance", className: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]" },
  OUT_OF_SERVICE: { label: "Out of Service", className: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]" },
  DECOMMISSIONED: { label: "Decommissioned", className: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]" },
};

function StatusBadge({ status }: { status: EquipmentStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.OPERATIONAL;
  return (
    <span className={cn("inline-flex items-center rounded px-2 py-0.5 text-micro font-medium", cfg.className)}>
      {cfg.label}
    </span>
  );
}

function RowActions({ eq, onEdit, onDelete }: { eq: Equipment; onEdit: () => void; onDelete: () => void }) {
  const hasBatches = (eq._count?.batches ?? 0) > 0;

  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${eq.name}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <RoleGate roles={["ADMIN", "PRODUCTION"]}>
            <DropdownMenuItem onClick={onEdit} className="gap-2 text-small">
              <Pencil size={13} aria-hidden="true" /> Edit
            </DropdownMenuItem>
          </RoleGate>
          <RoleGate roles={["ADMIN"]}>
            <DropdownMenuSeparator />
            {hasBatches ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuItem
                    aria-disabled="true"
                    onSelect={(e) => e.preventDefault()}
                    className="gap-2 text-small text-[var(--color-danger)] opacity-50 cursor-not-allowed"
                  >
                    <Trash2 size={13} aria-hidden="true" /> Delete
                  </DropdownMenuItem>
                </TooltipTrigger>
                <TooltipContent side="left">
                  Equipment has production history
                </TooltipContent>
              </Tooltip>
            ) : (
              <DropdownMenuItem onClick={onDelete} className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]">
                <Trash2 size={13} aria-hidden="true" /> Delete
              </DropdownMenuItem>
            )}
          </RoleGate>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function buildColumns(
  onEdit: (eq: Equipment) => void,
  onDelete: (id: string, name: string) => void,
): ColumnDef<Equipment>[] {
  return [
    {
      accessorKey: "name",
      header: "Equipment",
      enableSorting: true,
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-[var(--color-foreground)]">{row.original.name}</p>
          <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">{row.original.code}</p>
        </div>
      ),
    },
    {
      accessorKey: "type",
      header: "Type",
      enableSorting: false,
      cell: ({ row }) => <span className="text-small text-[var(--color-foreground-muted)]">{TYPE_LABELS[row.original.type] ?? row.original.type}</span>,
    },
    {
      accessorKey: "location",
      header: "Location",
      enableSorting: false,
      cell: ({ row }) => <span className="text-small text-[var(--color-foreground-muted)]">{row.original.location ?? "—"}</span>,
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "batches",
      header: "Batches",
      enableSorting: false,
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {row.original._count?.batches ?? 0}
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
          eq={row.original}
          onEdit={() => onEdit(row.original)}
          onDelete={() => onDelete(row.original.id, row.original.name)}
        />
      ),
    },
  ];
}

export default function EquipmentPage() {
  const router = useRouter();
  const confirm = useConfirm();

  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | undefined>();

  const [{ page, limit, search, sort, sortDir }] = useTableParams();
  const [typeFilter, setTypeFilter] = useQueryState("type", parseAsString.withDefault("all"));
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = useEquipmentList({
    page, limit,
    search: search || undefined,
    sort: sort || undefined,
    sortDir: sortDir || undefined,
    type: typeFilter === "all" ? undefined : typeFilter || undefined,
    status: statusFilter === "all" ? undefined : statusFilter || undefined,
  });

  const createMutation = useCreateEquipment();
  const updateMutation = useUpdateEquipment(editingEquipment?.id ?? "");
  const deleteMutation = useDeleteEquipment();

  const openCreate = useCallback(() => { setModalMode("create"); setEditingEquipment(undefined); setModalOpen(true); }, []);
  const openEdit = useCallback((eq: Equipment) => { setModalMode("edit"); setEditingEquipment(eq); setModalOpen(true); }, []);

  const handleSubmit = useCallback(async (data: EquipmentFormValues) => {
    const payload = {
      ...data,
      code: data.code || undefined,
      lastCalibratedAt: data.lastCalibratedAt || undefined,
      nextCalibrationDue: data.nextCalibrationDue || undefined,
      lastMaintenanceAt: data.lastMaintenanceAt || undefined,
      nextMaintenanceDue: data.nextMaintenanceDue || undefined,
    };
    if (modalMode === "create") {
      await createMutation.mutateAsync(payload);
    } else {
      await updateMutation.mutateAsync(payload);
    }
    setModalOpen(false);
  }, [modalMode, createMutation, updateMutation]);

  const handleDelete = useCallback(async (id: string, name: string) => {
    const ok = await confirm({
      title: "Delete Equipment",
      message: `"${name}" will be permanently deleted. This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(id);
  }, [confirm, deleteMutation]);

  const columns = useMemo(() => buildColumns(openEdit, handleDelete), [openEdit, handleDelete]);
  const items = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={typeFilter} onValueChange={setTypeFilter}>
        <SelectTrigger className="h-8 w-[140px] text-small"><SelectValue placeholder="Type" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All types</SelectItem>
          {EQUIPMENT_TYPES.map((t) => (
            <SelectItem key={t} value={t} className="text-small">{TYPE_LABELS[t] ?? t}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[130px] text-small"><SelectValue placeholder="Status" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All statuses</SelectItem>
          {Object.entries(STATUS_CONFIG).map(([v, cfg]) => (
            <SelectItem key={v} value={v} className="text-small">{cfg.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        <Button size="sm" onClick={openCreate}>
          <Plus size={14} aria-hidden="true" /> New Equipment
        </Button>
      </RoleGate>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Equipment" />
      <ErrorState description="Could not load equipment." retry={refetch} />
    </div>
  );

  const isFiltered = search || typeFilter !== "all" || statusFilter !== "all";
  const isEmpty = !isLoading && items.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Equipment" description="Track manufacturing equipment, calibration schedules, and batch history." />

      <DataTable
        columns={columns} data={items} total={total} isLoading={isLoading}
        searchPlaceholder="Search equipment…" actions={toolbarActions}
        activeFilters={[
          ...(statusFilter !== "all" ? [{
            key: "status",
            label: "Status",
            value: STATUS_CONFIG[statusFilter as EquipmentStatus]?.label ?? statusFilter,
            onClear: () => setStatusFilter("all"),
          }] : []),
        ]}
        onRowClick={(row) => router.push(`/equipment/${row.id}`)}
        emptyState={isEmpty ? (
          isFiltered ? (
            <EmptyState icon={Wrench} title="No equipment matches your filters"
              description="Try adjusting your search or filters."
              action={{ label: "Clear filters", onClick: () => { setTypeFilter("all"); setStatusFilter("all"); } }} />
          ) : (
            <EmptyState icon={Wrench} title="No equipment yet"
              description="Add your first piece of equipment to start linking it to batch records."
              action={{ label: "+ Add Equipment", onClick: openCreate }} />
          )
        ) : undefined}
      />

      <EquipmentFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        mode={modalMode}
        equipment={editingEquipment}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
