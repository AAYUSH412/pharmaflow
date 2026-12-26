"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, SlidersHorizontal, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate, formatDateTime, formatINR } from "@/lib/format";
import { useRawMaterial, useStockLedger, useDeleteRawMaterial } from "@/lib/queries/raw-materials";
import { cn } from "@/lib/utils";
import { isInboundMovement } from "@/types/raw-material";
import { AdjustStockModal } from "../_components/AdjustStockModal";
import { StockBar, StockStatusBadge } from "../_components/StockBar";
import { StockMovementBadge } from "../_components/StockMovementBadge";

export default function RawMaterialDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const deleteMutation = useDeleteRawMaterial();
  const [adjustOpen, setAdjustOpen] = useState(false);

  const { data: m, isLoading, isError, refetch } = useRawMaterial(id);
  const { data: ledger = [], isLoading: loadingLedger } = useStockLedger(id);

  async function handleDeactivate() {
    const ok = await confirm({
      title: "Deactivate Material",
      message: `"${m!.name}" will be deactivated and hidden from lists.`,
      confirmLabel: "Deactivate",
      variant: "destructive",
    });
    if (ok) {
      deleteMutation.mutate(id, {
        onSuccess: () => {
          queryClient.removeQueries({ queryKey: ["raw-materials", "detail", id] });
          router.replace("/raw-materials");
        },
      });
    }
  }

  if (isLoading) return <DetailSkeleton sections={3} />;

  if (isError || !m) return (
    <ErrorState
      description="Could not load raw material."
      retry={refetch}
      action={{ label: "Back to materials", onClick: () => router.push("/raw-materials") }}
    />
  );

  const actions = (
    <div className="flex items-center gap-2">
      <StockStatusBadge material={m} />
      <RoleGate roles={["ADMIN", "PRODUCTION"]}>
        <Button size="sm" onClick={() => setAdjustOpen(true)}>
          <SlidersHorizontal size={13} aria-hidden="true" />
          Adjust Stock
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="More actions">
              <MoreHorizontal size={14} aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem
              onClick={() => router.push(`/raw-materials/${id}/edit`)}
              className="gap-2 text-small"
            >
              <Pencil size={13} aria-hidden="true" /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={handleDeactivate}
              className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]"
            >
              <Trash2 size={13} aria-hidden="true" /> Deactivate
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </RoleGate>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={m.name}
        description={[m.code, m.category, m.supplier?.name].filter(Boolean).join(" · ")}
        breadcrumb={[
          { label: "Raw Materials", href: "/raw-materials" },
          { label: m.name },
        ]}
        actions={actions}
      />

      {/* Stock overview bar — always visible */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-small font-semibold text-[var(--color-foreground)]">Stock Level</p>
          <RoleGate roles={["ADMIN", "PRODUCTION"]}>
            <button
              onClick={() => setAdjustOpen(true)}
              className="text-caption text-[var(--color-primary)] hover:underline"
            >
              Adjust stock
            </button>
          </RoleGate>
        </div>
        <StockBar material={m} showLabel />
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            ["Current", `${m.currentStock} ${m.unit}`, m.minStockLevel != null && m.currentStock < m.minStockLevel ? "text-[var(--color-danger)]" : "text-[var(--color-foreground)]"],
            ["Minimum", m.minStockLevel != null ? `${m.minStockLevel} ${m.unit}` : "—", "text-[var(--color-foreground-muted)]"],
            ["Maximum", m.maxStockLevel != null ? `${m.maxStockLevel} ${m.unit}` : "—", "text-[var(--color-foreground-muted)]"],
          ].map(([label, value, color]) => (
            <div key={label as string} className="rounded-lg bg-[var(--color-surface-muted)] px-4 py-3 text-center">
              <p className="text-caption text-[var(--color-foreground-subtle)]">{label}</p>
              <p className={cn("font-mono text-small font-semibold mt-0.5", color as string)}>{value}</p>
            </div>
          ))}
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="ledger">
            Stock Ledger
            {ledger.length > 0 && (
              <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 text-caption text-[var(--color-foreground-subtle)]">
                {ledger.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* ── Overview tab ─────────────────────────────────────────────────── */}
        <TabsContent value="overview" className="mt-4 space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

            {/* Material details */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
              <div className="px-5 py-3">
                <p className="text-small font-semibold">Material Details</p>
              </div>
              <div className="px-5 py-4 space-y-2.5">
                {[
                  ["Code", m.code],
                  ["Unit", m.unit],
                  ["Category", m.category],
                  ["Supplier", m.supplier?.name],
                  ["Unit price", m.unitPrice != null ? `${formatINR(m.unitPrice)} / ${m.unit}` : null],
                  ["Shelf life", m.shelfLife != null ? `${m.shelfLife} months` : null],
                  ["Storage", m.storageConditions],
                ].filter(([, v]) => v != null).map(([label, value]) => (
                  <div key={label as string} className="flex justify-between gap-4 text-small">
                    <span className="text-[var(--color-foreground-muted)]">{label}</span>
                    <span className="font-medium text-right">{value}</span>
                  </div>
                ))}
              </div>
              {m.specifications && (
                <div className="px-5 py-4">
                  <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-2">
                    Specifications
                  </p>
                  <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-line">
                    {m.specifications}
                  </p>
                </div>
              )}
            </div>

            {/* Right: PO history + Formulation usage */}
            <div className="space-y-4">
              {/* PO purchase history */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                <div className="px-5 py-3 border-b border-[var(--color-border)]">
                  <p className="text-small font-semibold">
                    Purchase History{" "}
                    <span className="font-normal text-[var(--color-foreground-subtle)]">
                      ({m.purchaseOrderItems?.length ?? 0})
                    </span>
                  </p>
                </div>
                {(m.purchaseOrderItems?.length ?? 0) === 0 ? (
                  <p className="px-5 py-4 text-small text-[var(--color-foreground-subtle)]">
                    No purchase orders yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {(m.purchaseOrderItems ?? []).slice(0, 5).map((poi) => (
                      <div key={poi.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-small font-mono font-medium truncate">
                            {poi.purchaseOrder.poNumber}
                          </p>
                          <p className="text-caption text-[var(--color-foreground-subtle)]">
                            {poi.purchaseOrder.supplier.name} · {formatDate(poi.purchaseOrder.orderDate)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-small">{poi.quantity} {poi.unit}</p>
                          <p className="text-caption text-[var(--color-foreground-subtle)]">
                            {formatINR(poi.unitPrice)}/{poi.unit}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Formulation usage */}
              {(m.formulationIngredients?.length ?? 0) > 0 && (
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                  <div className="px-5 py-3 border-b border-[var(--color-border)]">
                    <p className="text-small font-semibold">
                      Used in Formulations{" "}
                      <span className="font-normal text-[var(--color-foreground-subtle)]">
                        ({m.formulationIngredients?.length})
                      </span>
                    </p>
                  </div>
                  <div className="divide-y divide-[var(--color-border)]">
                    {(m.formulationIngredients ?? []).map((fi) => (
                      <div key={fi.id} className="px-5 py-3 flex items-center justify-between">
                        <div>
                          <p className="text-small font-medium">{fi.formulation.name}</p>
                          <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">
                            {fi.formulation.code}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-small">{fi.quantity} {fi.unit}</p>
                          {fi.percentage != null && (
                            <p className="text-caption text-[var(--color-foreground-subtle)]">
                              {fi.percentage}%
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── Stock Ledger tab ──────────────────────────────────────────────── */}
        <TabsContent value="ledger" className="mt-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
              <p className="text-small font-semibold">
                Movement History
                {!loadingLedger && (
                  <span className="ml-2 font-normal text-[var(--color-foreground-subtle)]">
                    ({ledger.length} entries)
                  </span>
                )}
              </p>
              <RoleGate roles={["ADMIN", "PRODUCTION"]}>
                <Button variant="outline" size="sm" className="h-7" onClick={() => setAdjustOpen(true)}>
                  <SlidersHorizontal size={12} aria-hidden="true" />
                  Adjust Stock
                </Button>
              </RoleGate>
            </div>

            {loadingLedger ? (
              <div className="px-5 py-8 text-center text-small text-[var(--color-foreground-subtle)]">
                Loading ledger…
              </div>
            ) : ledger.length === 0 ? (
              <div className="px-5 py-8 text-center text-small text-[var(--color-foreground-subtle)]">
                No stock movements recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                      <th className="px-5 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
                        Date
                      </th>
                      <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
                        Type
                      </th>
                      <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
                        Qty
                      </th>
                      <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
                        Reference
                      </th>
                      <th className="px-5 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
                        Notes
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {ledger.map((mov) => (
                      <tr key={mov.id} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                        <td className="px-5 py-3">
                          <span className="text-small">{formatDateTime(mov.createdAt)}</span>
                        </td>
                        <td className="px-4 py-3">
                          <StockMovementBadge type={mov.type} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={cn(
                            "font-mono text-small font-medium",
                            isInboundMovement(mov.type)
                              ? "text-[var(--color-success-foreground)]"
                              : "text-[var(--color-danger-foreground)]",
                          )}>
                            {isInboundMovement(mov.type) ? "+" : "−"}{mov.quantity} {mov.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {mov.reference ? (
                            <span className="font-mono text-small text-[var(--color-foreground-muted)]">
                              {mov.reference}
                            </span>
                          ) : (
                            <span className="text-caption text-[var(--color-foreground-subtle)]">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-small text-[var(--color-foreground-muted)]">
                            {mov.notes ?? "—"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ── Audit Log tab ─────────────────────────────────────────────────── */}
        <TabsContent value="audit" className="mt-4">
          <AuditLogPanel entityType="raw_material" entityId={id} />
        </TabsContent>
      </Tabs>

      {/* Adjust Stock Modal */}
      <AdjustStockModal
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
        materialId={id}
        materialName={m.name}
        currentStock={m.currentStock}
        unit={m.unit}
      />
    </div>
  );
}
