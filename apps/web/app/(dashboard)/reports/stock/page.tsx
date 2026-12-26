"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { parseAsString, useQueryState } from "nuqs";
import { AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStockSummaryReport } from "@/lib/queries/reports";
import { formatINR } from "@/lib/format";
import { ExportCSVButton } from "../_components/ExportCSVButton";
import { cn } from "@/lib/utils";
import type { StockSummaryRow } from "@/types/report";
import { RoleGate } from "@/components/shared/RoleGate";

type StockStatus = StockSummaryRow["status"];

const STATUS_CONFIG: Record<StockStatus, { label: string; badge: string; dot: string }> = {
  OK:       { label: "OK",       badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  dot: "bg-[var(--color-success)]" },
  LOW:      { label: "Low",      badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",  dot: "bg-[var(--color-warning)]" },
  CRITICAL: { label: "Critical", badge: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]",    dot: "bg-[var(--color-danger)]" },
  UNKNOWN:  { label: "Unknown",  badge: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",  dot: "bg-[var(--color-neutral)]" },
};

function StockStatusBadge({ status }: { status: StockStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium", cfg.badge)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

const STATUS_FILTERS = ["all", "CRITICAL", "LOW", "OK", "UNKNOWN"] as const;
const STATUS_FILTER_LABELS: Record<string, string> = {
  all: "All statuses", CRITICAL: "Critical", LOW: "Low", OK: "OK", UNKNOWN: "Unknown",
};

function StockReportPage() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useQueryState("status", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = useStockSummaryReport();

  const filtered = useMemo(() => {
    const all = data?.summary ?? [];
    if (statusFilter === "all") return all;
    return all.filter((m) => m.status === statusFilter);
  }, [data, statusFilter]);

  // Sort: CRITICAL first, then LOW, then OK, then UNKNOWN
  const sorted = useMemo(() => {
    const order: Record<StockStatus, number> = { CRITICAL: 0, LOW: 1, UNKNOWN: 2, OK: 3 };
    return [...filtered].sort((a, b) => (order[a.status] ?? 4) - (order[b.status] ?? 4));
  }, [filtered]);

  const csvRows = useMemo(() => sorted.map((m) => [
    m.code, m.name, m.category ?? "", m.unit, m.currentStock,
    m.minStockLevel ?? "", m.maxStockLevel ?? "", m.unitPrice ?? "", m.stockValue, m.status,
  ]), [sorted]);

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="h-8 w-[150px] text-small">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          {STATUS_FILTERS.map((s) => (
            <SelectItem key={s} value={s} className="text-small">{STATUS_FILTER_LABELS[s]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ExportCSVButton
        filename="stock-summary"
        headers={["Code", "Name", "Category", "Unit", "Current Stock", "Min Level", "Max Level", "Unit Price", "Stock Value", "Status"]}
        rows={csvRows}
        disabled={isLoading}
      />
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Stock Summary" breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Stock" }]} />
      <ErrorState description="Could not load stock summary." retry={refetch} />
    </div>
  );

  const totals = data?.totals;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Summary"
        description={totals ? `${totals.totalMaterials} active materials · stock value ${formatINR(totals.totalStockValue)}` : "Loading…"}
        breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Stock" }]}
        actions={toolbarActions}
      />

      {/* KPI row */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : totals && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
            <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">Total Stock Value</p>
            <p className="mt-1 text-h1 font-mono font-semibold tracking-tight text-[var(--color-primary)]">
              {formatINR(totals.totalStockValue)}
            </p>
          </div>
          <div className={cn(
            "rounded-xl border px-5 py-4",
            totals.criticalCount > 0
              ? "border-[var(--color-danger-tint)] bg-[var(--color-danger-tint)]"
              : "border-[var(--color-border)] bg-[var(--color-surface)]",
          )}>
            <p className={cn(
              "text-caption uppercase tracking-wide font-medium",
              totals.criticalCount > 0 ? "text-[var(--color-danger-foreground)]" : "text-[var(--color-foreground-muted)]",
            )}>
              Critical
              {totals.criticalCount > 0 && <AlertTriangle size={11} className="inline ml-1" aria-hidden="true" />}
            </p>
            <p className={cn(
              "mt-1 text-h1 font-mono font-semibold tracking-tight",
              totals.criticalCount > 0 ? "text-[var(--color-danger-foreground)]" : "text-[var(--color-foreground)]",
            )}>
              {totals.criticalCount}
            </p>
          </div>
          <div className={cn(
            "rounded-xl border px-5 py-4",
            totals.lowCount > 0
              ? "border-[var(--color-warning-tint)] bg-[var(--color-warning-tint)]"
              : "border-[var(--color-border)] bg-[var(--color-surface)]",
          )}>
            <p className={cn(
              "text-caption uppercase tracking-wide font-medium",
              totals.lowCount > 0 ? "text-[var(--color-warning-foreground)]" : "text-[var(--color-foreground-muted)]",
            )}>
              Low Stock
            </p>
            <p className={cn(
              "mt-1 text-h1 font-mono font-semibold tracking-tight",
              totals.lowCount > 0 ? "text-[var(--color-warning-foreground)]" : "text-[var(--color-foreground)]",
            )}>
              {totals.lowCount}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
            <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">OK</p>
            <p className="mt-1 text-h1 font-mono font-semibold tracking-tight text-[var(--color-success-foreground)]">
              {totals.okCount}
            </p>
          </div>
        </div>
      )}

      {/* Alert banner for critical items */}
      {!isLoading && (totals?.criticalCount ?? 0) > 0 && statusFilter === "all" && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-danger-tint)] bg-[var(--color-danger-tint)] px-4 py-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-danger-foreground)]" aria-hidden="true" />
          <p className="text-small text-[var(--color-danger-foreground)]">
            <span className="font-semibold">{totals?.criticalCount} material(s) are at zero or negative stock.</span>{" "}
            Immediate restocking required.{" "}
            <button
              type="button"
              onClick={() => setStatusFilter("CRITICAL")}
              className="underline font-medium hover:no-underline cursor-pointer"
            >
              View critical only
            </button>
          </p>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
          <h2 className="text-h3">
            Inventory Levels
            {statusFilter !== "all" && (
              <span className="ml-2 font-normal text-small text-[var(--color-foreground-muted)]">
                · {STATUS_FILTER_LABELS[statusFilter]} ({sorted.length})
              </span>
            )}
          </h2>
        </div>
        {isLoading ? (
          <div className="p-5 space-y-3">{[...Array(15)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-small">
              <thead>
                <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                  {["Code", "Name", "Category", "Current Stock", "Min Level", "Unit Price", "Stock Value", "Status"].map((h, i) => (
                    <th key={h} className={cn(
                      "px-4 py-2.5 text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide whitespace-nowrap",
                      i <= 2 ? "text-left" : "text-right",
                      i === 7 ? "text-left" : "",
                    )}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {sorted.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-small text-[var(--color-foreground-subtle)]">
                      No materials match this filter.
                    </td>
                  </tr>
                ) : sorted.map((m) => (
                  <tr
                    key={m.id}
                    className="hover:bg-[var(--color-surface-muted)] transition-colors cursor-pointer"
                    onClick={() => router.push(`/raw-materials/${m.id}`)}
                  >
                    <td className="px-4 py-3 font-mono text-caption text-[var(--color-foreground-muted)]">{m.code}</td>
                    <td className="px-4 py-3 font-medium max-w-[200px]">
                      <p className="truncate">{m.name}</p>
                    </td>
                    <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{m.category ?? "—"}</td>
                    <td className={cn(
                      "px-4 py-3 text-right font-mono font-medium",
                      m.status === "CRITICAL" ? "text-[var(--color-danger-foreground)]"
                        : m.status === "LOW" ? "text-[var(--color-warning-foreground)]"
                        : "",
                    )}>
                      {m.currentStock.toLocaleString()} {m.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[var(--color-foreground-muted)]">
                      {m.minStockLevel != null ? m.minStockLevel.toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[var(--color-foreground-muted)]">
                      {m.unitPrice != null ? formatINR(m.unitPrice) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {m.stockValue > 0 ? formatINR(m.stockValue) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <StockStatusBadge status={m.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
              {sorted.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[var(--color-border-strong)] bg-[var(--color-surface-muted)]">
                    <td className="px-4 py-3 font-semibold" colSpan={6}>
                      {sorted.length} materials
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--color-primary)]">
                      {formatINR(sorted.reduce((s, m) => s + m.stockValue, 0))}
                    </td>
                    <td className="px-4 py-3" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StockReport() {
  return (
    <RoleGate roles={["ADMIN", "ACCOUNTS", "PRODUCTION"]} redirectOnDeny>
      <StockReportPage />
    </RoleGate>
  );
}
