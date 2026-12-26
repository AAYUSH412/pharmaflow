"use client";

import { useMemo } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { useBatchProductionReport } from "@/lib/queries/reports";
import { currentFY, fyLabel } from "@/lib/financial-year";
import { FYSelector } from "../_components/FYSelector";
import { ExportCSVButton } from "../_components/ExportCSVButton";
import { cn } from "@/lib/utils";
import { RoleGate } from "@/components/shared/RoleGate";

function PassRateBar({ rate }: { rate: number | null }) {
  if (rate == null) return <span className="text-[var(--color-foreground-subtle)] text-small">—</span>;
  const color = rate >= 90 ? "var(--color-success)" : rate >= 70 ? "var(--color-warning)" : "var(--color-danger)";
  const textColor = rate >= 90 ? "text-[var(--color-success-foreground)]" : rate >= 70 ? "text-[var(--color-warning-foreground)]" : "text-[var(--color-danger-foreground)]";
  return (
    <div className="flex items-center gap-2 justify-end">
      <div className="w-16 h-1.5 rounded-full bg-[var(--color-surface-muted)] overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(rate, 100)}%`, background: color }} />
      </div>
      <span className={cn("font-mono text-small font-medium", textColor)}>{rate}%</span>
    </div>
  );
}

function BatchProductionReportPage() {
  const [fy, setFY] = useQueryState("fy", parseAsString.withDefault(currentFY()));
  const { data, isLoading, isError, refetch } = useBatchProductionReport(fy);

  const csvRows = useMemo(() => (data?.byFormulation ?? []).map((f) => [
    f.formulation.code, f.formulation.name, f.batchCount, f.completedCount,
    f.qcPassRate != null ? `${f.qcPassRate}%` : "",
    f.avgYieldPercent != null ? `${f.avgYieldPercent}%` : "",
    f.totalPlannedQty, f.totalActualQty,
  ]), [data]);

  const stats = data?.overallStats;

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Batch Production" breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Batch Production" }]} />
      <ErrorState description="Could not load batch production report." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batch Production"
        description={data ? `${fyLabel(data.financialYear)} · ${stats?.totalBatches ?? 0} batches` : "Loading…"}
        breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Batch Production" }]}
        actions={
          <div className="flex items-center gap-2">
            <FYSelector value={fy} onChange={setFY} />
            <ExportCSVButton
              filename={`batch-production-${fy}`}
              headers={["Code", "Formulation", "Total Batches", "Completed", "QC Pass Rate", "Avg Yield %", "Planned Qty", "Actual Qty"]}
              rows={csvRows}
              disabled={isLoading}
            />
          </div>
        }
      />

      {/* Overall KPI row */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[1,2,3,4].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : stats && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: "Total Batches", value: stats.totalBatches.toString() },
            { label: "Completed", value: stats.completedBatches.toString() },
            { label: "In Progress", value: stats.inProgressBatches.toString() },
            { label: "QC Pass Rate", value: stats.qcPassRate != null ? `${stats.qcPassRate}%` : "—" },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
              <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">{label}</p>
              <p className="mt-1 text-h1 font-mono font-semibold tracking-tight">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* By formulation table */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--color-border)]">
          <h2 className="text-h3">Formulation-wise Breakdown</h2>
        </div>
        {isLoading ? (
          <div className="p-5 space-y-3">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-small">
              <thead>
                <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                  {["Formulation", "Batches", "Completed", "QC Pass Rate", "Avg Yield", "Planned Qty", "Actual Qty"].map((h, i) => (
                    <th key={h} className={cn(
                      "px-4 py-2.5 text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide whitespace-nowrap",
                      i === 0 ? "text-left" : "text-right",
                    )}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {(data?.byFormulation ?? []).length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-small text-[var(--color-foreground-subtle)]">No batches for this period.</td></tr>
                ) : (data?.byFormulation ?? []).map((f) => (
                  <tr key={f.formulation.id} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium truncate max-w-[200px]">{f.formulation.name}</p>
                      <p className="text-caption font-mono text-[var(--color-foreground-subtle)]">{f.formulation.code}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{f.batchCount}</td>
                    <td className="px-4 py-3 text-right font-mono text-[var(--color-success-foreground)]">{f.completedCount}</td>
                    <td className="px-4 py-3 text-right"><PassRateBar rate={f.qcPassRate} /></td>
                    <td className="px-4 py-3 text-right font-mono">
                      {f.avgYieldPercent != null
                        ? <span className={cn(f.avgYieldPercent >= 95 ? "text-[var(--color-success-foreground)]" : f.avgYieldPercent >= 80 ? "" : "text-[var(--color-warning-foreground)]")}>{f.avgYieldPercent}%</span>
                        : <span className="text-[var(--color-foreground-subtle)]">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{f.totalPlannedQty.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium">{f.totalActualQty.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BatchProductionReport() {
  return (
    <RoleGate roles={["ADMIN", "ACCOUNTS", "PRODUCTION"]} redirectOnDeny>
      <BatchProductionReportPage />
    </RoleGate>
  );
}
