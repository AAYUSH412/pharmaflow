"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, FlaskConical, Pencil, Wrench } from "lucide-react";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import {
  useEquipmentBatches, useEquipmentItem, useUpdateEquipment, useUpdateEquipmentStatus,
} from "@/lib/queries/equipment";
import { cn } from "@/lib/utils";
import {
  EQUIPMENT_STATUSES, QUALIFICATION_STATUSES, type EquipmentFormValues,
} from "@/schemas/equipment";
import type { Equipment, EquipmentStatus } from "@/types/equipment";
import { EquipmentFormModal } from "../_components/EquipmentFormModal";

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

const QUAL_LABELS: Record<string, string> = {
  NOT_QUALIFIED: "Not Qualified", IQ_DONE: "IQ Done", OQ_DONE: "OQ Done",
  PQ_DONE: "PQ Done", FULLY_QUALIFIED: "Fully Qualified",
};

function StatusBadge({ status }: { status: EquipmentStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={cn("inline-flex items-center rounded px-2 py-0.5 text-micro font-medium", cfg.className)}>
      {cfg.label}
    </span>
  );
}

function DetailField({ label, value, mono }: { label: string; value?: string | number | null; mono?: boolean }) {
  if (value == null || value === "") return null;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-caption text-[var(--color-foreground-subtle)] uppercase tracking-wide">{label}</dt>
      <dd className={cn("text-small text-[var(--color-foreground)]", mono && "font-mono")}>{String(value)}</dd>
    </div>
  );
}

function BatchHistoryTab({ equipmentId }: { equipmentId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useEquipmentBatches(equipmentId, page);
  const batches = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const totalPages = data?.meta?.totalPages ?? 1;

  if (isLoading) return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
    </div>
  );
  if (!batches.length) return (
    <EmptyState icon={FlaskConical} title="No batches yet" description="Batches produced on this equipment will appear here." />
  );

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
        <table className="w-full">
          <thead>
            <tr className="bg-[var(--color-surface-muted)]">
              {["Batch #", "Formulation", "Status", "Planned Qty", "Actual Qty", "Created"].map((h) => (
                <th key={h} className="px-4 py-2.5 text-left text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {batches.map((b) => (
              <tr key={b.id} className="border-t border-[var(--color-border)] hover:bg-[var(--color-surface-muted)] transition-colors">
                <td className="px-4 py-3 font-mono text-small font-medium">{b.batchNumber}</td>
                <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)]">{b.formulation?.name ?? "—"}</td>
                <td className="px-4 py-3 text-small">{b.status}</td>
                <td className="px-4 py-3 font-mono text-small text-right">{b.plannedQty}</td>
                <td className="px-4 py-3 font-mono text-small text-right">{b.actualQty ?? "—"}</td>
                <td className="px-4 py-3 text-caption text-[var(--color-foreground-subtle)]">{formatDate(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-caption text-[var(--color-foreground-subtle)]">
          <span>{total} batches total</span>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost" size="sm" className="h-7 w-7 p-0"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </Button>
            <span className="px-2">Page {page} of {totalPages}</span>
            <Button
              variant="ghost" size="sm" className="h-7 w-7 p-0"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EquipmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);

  const { data: eq, isLoading, isError, refetch } = useEquipmentItem(id);
  const updateMutation = useUpdateEquipment(id);
  const statusMutation = useUpdateEquipmentStatus(id);

  async function handleEdit(data: EquipmentFormValues) {
    await updateMutation.mutateAsync({
      ...data,
      code: data.code || undefined,
      lastCalibratedAt: data.lastCalibratedAt || null,
      nextCalibrationDue: data.nextCalibrationDue || null,
      lastMaintenanceAt: data.lastMaintenanceAt || null,
      nextMaintenanceDue: data.nextMaintenanceDue || null,
    });
    setEditOpen(false);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !eq) return (
    <ErrorState description="Could not load equipment." retry={refetch}
      action={{ label: "Back to equipment", onClick: () => router.push("/equipment") }} />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={eq.name}
        breadcrumb={[{ label: "Equipment", href: "/equipment" }, { label: eq.name }]}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={eq.status} />

            {/* Quick status change */}
            <RoleGate roles={["ADMIN", "PRODUCTION"]}>
              <Select
                value={eq.status}
                onValueChange={(v) => statusMutation.mutate(v as EquipmentStatus)}
              >
                <SelectTrigger className="h-8 w-[150px] text-small" aria-label="Change status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EQUIPMENT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s} className="text-small">
                      {STATUS_CONFIG[s]?.label ?? s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </RoleGate>

            <RoleGate roles={["ADMIN", "PRODUCTION"]}>
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil size={14} aria-hidden="true" /> Edit
              </Button>
            </RoleGate>
          </div>
        }
      />

      {/* Info cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <h3 className="text-h3 font-semibold">Equipment Details</h3>
          <dl className="grid grid-cols-1 gap-3">
            <DetailField label="Code" value={eq.code} mono />
            <DetailField label="Type" value={TYPE_LABELS[eq.type] ?? eq.type} />
            <DetailField label="Location" value={eq.location} />
            <DetailField label="Capacity" value={eq.capacity != null ? `${eq.capacity}${eq.unit ? ` ${eq.unit}` : ""}` : null} />
            <DetailField label="Qualification" value={QUAL_LABELS[eq.qualificationStatus] ?? eq.qualificationStatus} />
            <DetailField label="Batches produced" value={eq._count?.batches} />
          </dl>
        </div>

        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <h3 className="text-h3 font-semibold">Calibration & Maintenance</h3>
          <dl className="grid grid-cols-1 gap-3">
            <DetailField label="Last calibrated" value={eq.lastCalibratedAt ? formatDate(eq.lastCalibratedAt) : null} />
            <DetailField label="Next calibration due" value={eq.nextCalibrationDue ? formatDate(eq.nextCalibrationDue) : null} />
            <DetailField label="Last maintenance" value={eq.lastMaintenanceAt ? formatDate(eq.lastMaintenanceAt) : null} />
            <DetailField label="Next maintenance due" value={eq.nextMaintenanceDue ? formatDate(eq.nextMaintenanceDue) : null} />
          </dl>
        </div>

        {eq.notes && (
          <div className="md:col-span-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-2">
            <h3 className="text-h3 font-semibold">Notes</h3>
            <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-wrap">{eq.notes}</p>
          </div>
        )}

        <div className="md:col-span-2 flex items-center gap-4 text-caption text-[var(--color-foreground-subtle)]">
          <span>Created {formatDate(eq.createdAt)}</span>
          <span>·</span>
          <span>Updated {formatDate(eq.updatedAt)}</span>
        </div>
      </div>

      {/* Batch history */}
      <div>
        <div className="mb-4 flex items-center gap-2">
          <FlaskConical size={15} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
          <h2 className="text-h3 font-semibold text-[var(--color-foreground)]">Batch History</h2>
        </div>
        <BatchHistoryTab equipmentId={id} />
      </div>

      <EquipmentFormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        mode="edit"
        equipment={eq}
        onSubmit={handleEdit}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
