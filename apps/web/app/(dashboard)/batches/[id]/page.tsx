"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, ChevronRight, FlaskConical, Loader2, Pencil, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBatch, useUpdateBatchStatus } from "@/lib/queries/batches";
import { formatDate, formatDateTime } from "@/lib/format";
import { BatchStatusBadge, QCStatusBadge, BATCH_STATUS_CONFIG } from "../_components/BatchStatusBadge";
import { QCActionModal } from "../_components/QCActionModal";
import { CompleteBatchModal } from "../_components/CompleteBatchModal";
import type { BatchStatus } from "@/types/batch";
import { BATCH_VALID_TRANSITIONS } from "@/types/batch";

// Status timeline — main lifecycle steps only
const TIMELINE_STEPS: BatchStatus[] = ["PLANNED", "IN_PROGRESS", "QC_PENDING", "QC_APPROVED", "COMPLETED"];

function BatchTimeline({ status }: { status: BatchStatus }) {
  const isTerminal = status === "CANCELLED" || status === "REJECTED";
  const currentIndex = TIMELINE_STEPS.indexOf(status);

  return (
    <div className="flex items-center gap-0 overflow-x-auto pb-1 pt-1">
      {isTerminal ? (
        <div className={cn(
          "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-small font-medium border",
          status === "CANCELLED"
            ? "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)] border-[var(--color-border)]"
            : "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)] border-[var(--color-danger-tint)]",
        )}>
          <X size={14} aria-hidden="true" />
          {status === "CANCELLED" ? "Batch Cancelled" : "Batch Rejected"}
        </div>
      ) : (
        TIMELINE_STEPS.map((step, idx) => {
          const isPast = currentIndex > idx;
          const isCurrent = currentIndex === idx;
          const cfg = BATCH_STATUS_CONFIG[step];
          return (
            <div key={step} className="flex items-center">
              <div className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-small font-medium whitespace-nowrap transition-colors",
                isCurrent ? cn(cfg.badge, "ring-1 ring-current/30") : "",
                isPast ? "text-[var(--color-success-foreground)] bg-[var(--color-success-tint)]" : "",
                !isCurrent && !isPast ? "text-[var(--color-foreground-subtle)] bg-transparent" : "",
              )}>
                {isPast && <Check size={12} aria-hidden="true" />}
                {isCurrent && <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} aria-hidden="true" />}
                {cfg.label}
              </div>
              {idx < TIMELINE_STEPS.length - 1 && (
                <ChevronRight
                  size={14}
                  className={cn(
                    "mx-0.5 shrink-0",
                    idx < currentIndex ? "text-[var(--color-success)]" : "text-[var(--color-foreground-subtle)]",
                  )}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

export default function BatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: batch, isLoading, isError, refetch } = useBatch(id);
  const statusMutation = useUpdateBatchStatus(id);

  const [qcModal, setQcModal] = useState<"approve" | "reject" | null>(null);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);

  if (isLoading) return <DetailSkeleton sections={3} />;
  if (isError || !batch) return (
    <ErrorState
      description="Could not load batch."
      retry={refetch}
      action={{ label: "Back to batches", onClick: () => router.push("/batches") }}
    />
  );

  const canTransition = (next: BatchStatus) =>
    BATCH_VALID_TRANSITIONS[batch.status]?.includes(next) ?? false;

  const isActive = !["COMPLETED", "REJECTED", "CANCELLED"].includes(batch.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title={batch.batchNumber}
        description={`${batch.formulation.name} · ${batch.plannedQty.toLocaleString()} units planned`}
        breadcrumb={[
          { label: "Batches", href: "/batches" },
          { label: batch.batchNumber },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <BatchStatusBadge status={batch.status} />
            <QCStatusBadge status={batch.qcStatus} />
            {isActive && (
              <RoleGate roles={["ADMIN", "PRODUCTION"]}>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push(`/batches/${id}/edit`)}
                >
                  <Pencil size={13} aria-hidden="true" /> Edit
                </Button>
              </RoleGate>
            )}
          </div>
        }
      />

      {/* Status timeline */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
        <BatchTimeline status={batch.status} />
      </div>

      {/* Action bar */}
      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        {isActive && (
          <div className="flex items-center gap-2 flex-wrap">
            {/* Start production */}
            {canTransition("IN_PROGRESS") && batch.status === "PLANNED" && (
              <Button
                size="sm"
                onClick={() => statusMutation.mutate("IN_PROGRESS")}
                disabled={statusMutation.isPending}
              >
                {statusMutation.isPending && <Loader2 size={13} className="animate-spin" />}
                <FlaskConical size={13} aria-hidden="true" />
                Start Production
              </Button>
            )}

            {/* Submit for QC */}
            {canTransition("QC_PENDING") && batch.status === "IN_PROGRESS" && (
              <Button
                size="sm"
                onClick={() => statusMutation.mutate("QC_PENDING")}
                disabled={statusMutation.isPending}
              >
                {statusMutation.isPending && <Loader2 size={13} className="animate-spin" />}
                Submit for QC
              </Button>
            )}

            {/* QC actions */}
            {batch.status === "QC_PENDING" && (
              <>
                <Button
                  size="sm"
                  className="bg-[var(--color-success)] hover:bg-[var(--color-success-foreground)] text-white"
                  onClick={() => setQcModal("approve")}
                >
                  <Check size={13} aria-hidden="true" /> Approve QC
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setQcModal("reject")}
                >
                  <X size={13} aria-hidden="true" /> Reject QC
                </Button>
              </>
            )}

            {/* Complete batch */}
            {batch.status === "QC_APPROVED" && canTransition("COMPLETED") && (
              <Button
                size="sm"
                onClick={() => setCompleteModalOpen(true)}
              >
                Complete Batch
              </Button>
            )}

            {/* Cancel — separator */}
            {canTransition("CANCELLED") && (
              <>
                <div className="w-px h-5 bg-[var(--color-border)]" aria-hidden="true" />
                <Button
                  size="sm"
                  variant="outline"
                  className="text-[var(--color-danger-foreground)] border-[var(--color-danger-tint)] hover:bg-[var(--color-danger-tint)]"
                  onClick={() => statusMutation.mutate("CANCELLED")}
                  disabled={statusMutation.isPending}
                >
                  Cancel Batch
                </Button>
              </>
            )}
          </div>
        )}
      </RoleGate>

      {/* Tabs */}
      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="ingredients">
            Ingredients
            {(batch._count?.ingredients ?? batch.ingredients?.length ?? 0) > 0 && (
              <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 py-0 text-caption font-medium">
                {batch._count?.ingredients ?? batch.ingredients?.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* Details tab */}
        <TabsContent value="details" className="mt-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Batch info */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--color-border)]">
                <h2 className="text-h3">Batch Information</h2>
              </div>
              <div className="px-5 py-4 space-y-3">
                {[
                  ["Batch Number", <span key="bn" className="font-mono font-medium">{batch.batchNumber}</span>],
                  ["Formulation", batch.formulation.name],
                  ["Formulation Code", <span key="fc" className="font-mono">{batch.formulation.code}</span>],
                  ["Category", batch.formulation.category ?? "—"],
                  ["Status", <BatchStatusBadge key="bs" status={batch.status} />],
                  ["QC Status", <QCStatusBadge key="qcs" status={batch.qcStatus} />],
                  ["Equipment", batch.equipment?.name ?? "—"],
                ].map(([label, value]) => (
                  <div key={label as string} className="flex justify-between text-small gap-4">
                    <span className="text-[var(--color-foreground-muted)] shrink-0">{label}</span>
                    <span className="font-medium text-right">{value as React.ReactNode}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Quantities & dates */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--color-border)]">
                <h2 className="text-h3">Quantities & Dates</h2>
              </div>
              <div className="px-5 py-4 space-y-3">
                {[
                  ["Planned Qty", <span key="pq" className="font-mono">{batch.plannedQty.toLocaleString()} units</span>],
                  ["Actual Qty", batch.actualQty != null
                    ? <span key="aq" className="font-mono">{batch.actualQty.toLocaleString()} units</span>
                    : <span key="aq" className="text-[var(--color-foreground-subtle)]">Not recorded</span>],
                  ["Start Date", formatDate(batch.startDate)],
                  ["End Date", batch.endDate ? formatDate(batch.endDate) : <span key="ed" className="text-[var(--color-foreground-subtle)]">—</span>],
                  ["Created", formatDateTime(batch.createdAt)],
                  ["Last Updated", formatDateTime(batch.updatedAt)],
                ].map(([label, value]) => (
                  <div key={label as string} className="flex justify-between text-small gap-4">
                    <span className="text-[var(--color-foreground-muted)] shrink-0">{label}</span>
                    <span className="font-medium text-right">{value as React.ReactNode}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* QC info */}
            {(batch.qcNotes || batch.approvedBy || batch.approvedAt) && (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden lg:col-span-2">
                <div className="px-5 py-3 border-b border-[var(--color-border)]">
                  <h2 className="text-h3">QC Information</h2>
                </div>
                <div className="px-5 py-4 space-y-3">
                  {batch.qcNotes && (
                    <div className="space-y-1">
                      <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">QC Notes</p>
                      <p className="text-small text-[var(--color-foreground)] whitespace-pre-wrap">{batch.qcNotes}</p>
                    </div>
                  )}
                  {batch.approvedBy && (
                    <div className="flex justify-between text-small gap-4">
                      <span className="text-[var(--color-foreground-muted)]">Approved By</span>
                      <span className="font-medium">{batch.approvedBy}</span>
                    </div>
                  )}
                  {batch.approvedAt && (
                    <div className="flex justify-between text-small gap-4">
                      <span className="text-[var(--color-foreground-muted)]">Approved At</span>
                      <span className="font-medium">{formatDateTime(batch.approvedAt)}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Notes */}
            {batch.notes && (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden lg:col-span-2">
                <div className="px-5 py-3 border-b border-[var(--color-border)]">
                  <h2 className="text-h3">Notes</h2>
                </div>
                <div className="px-5 py-4">
                  <p className="text-small text-[var(--color-foreground)] whitespace-pre-wrap">{batch.notes}</p>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Ingredients tab */}
        <TabsContent value="ingredients" className="mt-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
              <h2 className="text-h3">Batch Ingredients</h2>
              <p className="text-caption text-[var(--color-foreground-muted)]">
                Stock deducted on completion
              </p>
            </div>
            {!batch.ingredients || batch.ingredients.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-small text-[var(--color-foreground-subtle)]">
                  No ingredient records. Ingredients are populated when the batch is created.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-small">
                  <thead>
                    <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                      <th className="px-4 py-2.5 text-left text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">Material</th>
                      <th className="px-4 py-2.5 text-right text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">Planned Qty</th>
                      <th className="px-4 py-2.5 text-right text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">Actual Qty</th>
                      <th className="px-4 py-2.5 text-left text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">Lot #</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {batch.ingredients.map((ing) => (
                      <tr key={ing.id} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-medium">{ing.rawMaterial.name}</p>
                          <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">{ing.rawMaterial.code}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {ing.plannedQty.toLocaleString()} {ing.unit}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {ing.actualQty != null
                            ? `${ing.actualQty.toLocaleString()} ${ing.unit}`
                            : <span className="text-[var(--color-foreground-subtle)]">—</span>}
                        </td>
                        <td className="px-4 py-3 font-mono text-[var(--color-foreground-muted)]">
                          {ing.lotNumber ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Formulation ingredient reference (if no batch ingredients yet) */}
          {(!batch.ingredients || batch.ingredients.length === 0) && (batch.formulation.ingredients ?? []).length > 0 && (
            <div className="mt-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--color-border)]">
                <h2 className="text-h3">Formulation Ingredients (reference)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-small">
                  <thead>
                    <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                      <th className="px-4 py-2.5 text-left text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">Material</th>
                      <th className="px-4 py-2.5 text-right text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">Qty per batch</th>
                      <th className="px-4 py-2.5 text-right text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">Current Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {(batch.formulation.ingredients ?? []).map((ing) => {
                      const isShort = ing.rawMaterial.currentStock < ing.quantity;
                      return (
                        <tr key={ing.id} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                          <td className="px-4 py-3">
                            <p className="font-medium">{ing.rawMaterial.name}</p>
                            <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">{ing.rawMaterial.code}</p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {ing.quantity.toLocaleString()} {ing.unit}
                          </td>
                          <td className={cn(
                            "px-4 py-3 text-right font-mono",
                            isShort ? "text-[var(--color-danger-foreground)]" : "text-[var(--color-foreground-muted)]",
                          )}>
                            {ing.rawMaterial.currentStock.toLocaleString()} {ing.rawMaterial.unit}
                            {isShort && (
                              <AlertTriangle size={12} className="inline ml-1 mb-0.5" aria-hidden="true" />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Audit log tab */}
        <TabsContent value="audit" className="mt-4">
          <AuditLogPanel entityType="BatchRecord" entityId={id} />
        </TabsContent>
      </Tabs>

      {/* QC modal */}
      {qcModal && (
        <QCActionModal
          open={!!qcModal}
          onClose={() => setQcModal(null)}
          batch={batch}
          action={qcModal}
        />
      )}

      {/* Complete modal */}
      <CompleteBatchModal
        open={completeModalOpen}
        onClose={() => setCompleteModalOpen(false)}
        batch={batch}
      />
    </div>
  );
}
