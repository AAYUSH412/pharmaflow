"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { Copy, Pencil } from "lucide-react";
import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate } from "@/lib/format";
import { useCloneFormulation, useFormulation, useUpdateFormulation } from "@/lib/queries/formulations";
import { cn } from "@/lib/utils";
import { FORMULATION_STATUSES } from "@/schemas/formulation";
import type { FormulationStatus } from "@/types/formulation";
import { FormulationStatusBadge, FORM_STATUS_CONFIG } from "../_components/FormulationStatusBadge";
import { StockCheckPanel } from "../_components/StockCheckPanel";

export default function FormulationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const cloneMutation = useCloneFormulation();
  const updateMutation = useUpdateFormulation(id);
  const { data: f, isLoading, isError, refetch } = useFormulation(id);

  async function handleClone() {
    const ok = await confirm({
      title: "Clone Formulation",
      message: `A copy of "${f!.name}" will be created as a new DRAFT with all its ingredients.`,
      confirmLabel: "Clone",
    });
    if (ok) {
      const cloned = await cloneMutation.mutateAsync(id);
      router.push(`/formulations/${cloned.id}`);
    }
  }

  if (isLoading) return <DetailSkeleton sections={3} />;

  if (isError || !f) return (
    <ErrorState
      description="Could not load formulation."
      retry={refetch}
      action={{ label: "Back to formulations", onClick: () => router.push("/formulations") }}
    />
  );

  const ingredients = f.ingredients ?? [];

  const actions = (
    <div className="flex items-center gap-2">
      <FormulationStatusBadge status={f.status} />
      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        <Select
          value={f.status}
          onValueChange={(v) => updateMutation.mutate({ status: v })}
        >
          <SelectTrigger className="h-8 w-[140px] text-small" aria-label="Change status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FORMULATION_STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="text-small">
                {FORM_STATUS_CONFIG[s as FormulationStatus]?.label ?? s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </RoleGate>
      <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]}>
        <Button variant="outline" size="sm" onClick={handleClone} disabled={cloneMutation.isPending}>
          <Copy size={13} aria-hidden="true" /> Clone
        </Button>
        <Button variant="outline" size="sm" onClick={() => router.push(`/formulations/${id}/edit`)}>
          <Pencil size={13} aria-hidden="true" /> Edit
        </Button>
      </RoleGate>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={f.name}
        description={[f.code, `v${f.version}`, f.category].filter(Boolean).join(" · ")}
        breadcrumb={[
          { label: "Formulations", href: "/formulations" },
          { label: f.name },
        ]}
        actions={actions}
      />

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="stock-check">Stock Check</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* ── Details tab ───────────────────────────────────────────────── */}
        <TabsContent value="details" className="mt-4 space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Left: material info */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
              <div className="px-5 py-3">
                <p className="text-small font-semibold">Formulation Info</p>
              </div>
              <div className="px-5 py-4 space-y-2.5">
                {[
                  ["Code", f.code],
                  ["Category", f.category],
                  ["Version", `v${f.version}`],
                  ["Total weight", f.totalWeight != null ? `${f.totalWeight} g` : null],
                  ["Yield", f.yieldPercentage != null ? `${f.yieldPercentage}%` : null],
                  ["Min batch", f.minBatchSize != null ? `${f.minBatchSize} units` : null],
                  ["Max batch", f.maxBatchSize != null ? `${f.maxBatchSize} units` : null],
                  ["Batches run", String(f._count?.batchRecords ?? 0)],
                ].filter(([, v]) => v != null).map(([label, value]) => (
                  <div key={label as string} className="flex justify-between text-small">
                    <span className="text-[var(--color-foreground-muted)]">{label}</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))}
              </div>
              {f.description && (
                <div className="px-5 py-4">
                  <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-1">Description</p>
                  <p className="text-small text-[var(--color-foreground-muted)]">{f.description}</p>
                </div>
              )}
            </div>

            {/* Right: ingredients table */}
            <div className="lg:col-span-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <div className="px-5 py-3 border-b border-[var(--color-border)]">
                <p className="text-small font-semibold">
                  Ingredients
                  <span className="ml-2 font-normal text-[var(--color-foreground-subtle)]">
                    ({ingredients.length})
                  </span>
                </p>
              </div>
              {ingredients.length === 0 ? (
                <p className="px-5 py-6 text-small text-[var(--color-foreground-subtle)]">No ingredients added yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                        {["Raw Material", "Code", "Qty", "Unit", "%", "Notes"].map((h, i) => (
                          <th key={h} className={cn(
                            "px-4 py-2.5 text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]",
                            i >= 2 && i <= 4 ? "text-right" : "text-left",
                          )}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {ingredients.map((ing) => (
                        <tr key={ing.id} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                          <td className="px-4 py-3 text-small font-medium">{ing.rawMaterial.name}</td>
                          <td className="px-4 py-3 font-mono text-small text-[var(--color-foreground-muted)]">
                            {ing.rawMaterial.code}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-small">{ing.quantity}</td>
                          <td className="px-4 py-3 text-right text-small text-[var(--color-foreground-muted)]">{ing.unit}</td>
                          <td className="px-4 py-3 text-right font-mono text-small text-[var(--color-foreground-muted)]">
                            {ing.percentage != null ? `${ing.percentage}%` : "—"}
                          </td>
                          <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)]">
                            {ing.notes ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Batch history */}
          {(f.batchRecords?.length ?? 0) > 0 && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <div className="px-5 py-3 border-b border-[var(--color-border)]">
                <p className="text-small font-semibold">Batch History ({f.batchRecords?.length})</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                      {["Batch #", "Status", "Planned Qty", "Actual Qty", "Start Date"].map((h) => (
                        <th key={h} className="px-5 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {f.batchRecords?.map((b) => (
                      <tr
                        key={b.id}
                        className="hover:bg-[var(--color-surface-muted)] transition-colors cursor-pointer"
                        onClick={() => router.push(`/batches/${b.id}`)}
                      >
                        <td className="px-5 py-3 font-mono text-small font-medium">{b.batchNumber}</td>
                        <td className="px-5 py-3 text-small">{b.status}</td>
                        <td className="px-5 py-3 font-mono text-small">{b.plannedQty}</td>
                        <td className="px-5 py-3 font-mono text-small">{b.actualQty ?? "—"}</td>
                        <td className="px-5 py-3 text-small">
                          {b.startDate ? formatDate(b.startDate) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Instructions & quality */}
          {(f.instructions || f.qualityCriteria) && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {f.instructions && (
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
                  <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-2">
                    Manufacturing Instructions
                  </p>
                  <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-line">{f.instructions}</p>
                </div>
              )}
              {f.qualityCriteria && (
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
                  <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-2">
                    Quality Criteria
                  </p>
                  <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-line">{f.qualityCriteria}</p>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ── Stock Check tab ───────────────────────────────────────────── */}
        <TabsContent value="stock-check" className="mt-4">
          <StockCheckPanel
            formulationId={id}
            totalWeight={f.totalWeight ?? null}
            minBatchSize={f.minBatchSize ?? null}
            maxBatchSize={f.maxBatchSize ?? null}
          />
        </TabsContent>

        {/* ── Audit Log tab ─────────────────────────────────────────────── */}
        <TabsContent value="audit" className="mt-4">
          <AuditLogPanel entityType="formulation" entityId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
