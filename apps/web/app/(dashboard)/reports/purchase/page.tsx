"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { parseAsString, useQueryState } from "nuqs";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { usePurchaseSummaryReport } from "@/lib/queries/reports";
import { formatINR } from "@/lib/format";
import { currentFY, fyLabel } from "@/lib/financial-year";
import { FYSelector } from "../_components/FYSelector";
import { ExportCSVButton } from "../_components/ExportCSVButton";
import { cn } from "@/lib/utils";
import { RoleGate } from "@/components/shared/RoleGate";

const PurchaseBarChart = dynamic(
  () => import("../_components/PurchaseBarChart").then((m) => m.PurchaseBarChart),
  { ssr: false, loading: () => <Skeleton className="h-[260px] w-full rounded-lg" /> }
);

function PurchaseReportPage() {
  const router = useRouter();
  const [fy, setFY] = useQueryState("fy", parseAsString.withDefault(currentFY()));
  const { data, isLoading, isError, refetch } = usePurchaseSummaryReport(fy);

  const chartData = useMemo(() => (data?.monthly ?? []).map((m) => ({
    name: m.monthName,
    Ordered: m.totalOrdered,
    Paid: m.totalPaid,
  })), [data]);

  const csvRows = useMemo(() => (data?.monthly ?? []).map((m) => [
    m.monthName, m.poCount, m.totalOrdered, m.totalPaid,
  ]), [data]);

  const supplierCsvRows = useMemo(() => (data?.topSuppliers ?? []).map((s, i) => [
    i + 1, s.supplier.name, s.poCount, s.totalOrdered, s.totalPaid, s.outstanding,
  ]), [data]);

  const monthly = data?.monthly ?? [];
  const totals = {
    poCount: monthly.reduce((s, m) => s + m.poCount, 0),
    totalOrdered: monthly.reduce((s, m) => s + m.totalOrdered, 0),
    totalPaid: monthly.reduce((s, m) => s + m.totalPaid, 0),
  };

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Purchase Summary" breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Purchase" }]} />
      <ErrorState description="Could not load purchase summary." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Summary"
        description={data ? `${fyLabel(data.financialYear)} · ${totals.poCount} purchase orders` : "Loading…"}
        breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Purchase" }]}
        actions={
          <div className="flex items-center gap-2">
            <FYSelector value={fy} onChange={setFY} />
            <ExportCSVButton
              filename={`purchase-monthly-${fy}`}
              headers={["Month", "PO Count", "Total Ordered", "Total Paid"]}
              rows={csvRows}
              disabled={isLoading}
            />
          </div>
        }
      />

      {/* KPI row */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[1,2,3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[
            { label: "Total POs", value: totals.poCount.toString() },
            { label: "Total Ordered", value: formatINR(totals.totalOrdered) },
            { label: "Total Paid", value: formatINR(totals.totalPaid) },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
              <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">{label}</p>
              <p className="mt-1 text-h1 font-mono font-semibold tracking-tight">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Chart */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-5">
        <h2 className="text-h3 mb-4">Monthly Purchase Orders</h2>
        {isLoading ? <Skeleton className="h-[260px] w-full rounded-lg" /> : <PurchaseBarChart data={chartData} />}
      </div>

      {/* Top suppliers */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
          <h2 className="text-h3">Top Suppliers</h2>
          <ExportCSVButton
            filename={`purchase-suppliers-${fy}`}
            headers={["Rank", "Supplier", "PO Count", "Total Ordered", "Total Paid", "Outstanding"]}
            rows={supplierCsvRows}
            disabled={isLoading}
          />
        </div>
        {isLoading ? (
          <div className="p-5 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-small">
              <thead>
                <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                  {["#", "Supplier", "POs", "Total Ordered", "Total Paid", "Outstanding"].map((h, i) => (
                    <th key={h} className={cn("px-4 py-2.5 text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide", i <= 1 ? "text-left" : "text-right")}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {(data?.topSuppliers ?? []).length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-small text-[var(--color-foreground-subtle)]">No data for this period.</td></tr>
                ) : (data?.topSuppliers ?? []).map((s, i) => (
                  <tr key={s.supplier.id}
                    className="hover:bg-[var(--color-surface-muted)] transition-colors cursor-pointer"
                    onClick={() => router.push(`/suppliers/${s.supplier.id}`)}
                  >
                    <td className="px-4 py-3 font-mono text-caption text-[var(--color-foreground-subtle)] w-10">{i + 1}</td>
                    <td className="px-4 py-3 font-medium">{s.supplier.name}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.poCount}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium">{formatINR(s.totalOrdered)}</td>
                    <td className="px-4 py-3 text-right font-mono">{formatINR(s.totalPaid)}</td>
                    <td className={cn("px-4 py-3 text-right font-mono", s.outstanding > 0 ? "text-[var(--color-warning-foreground)] font-medium" : "text-[var(--color-foreground-muted)]")}>
                      {s.outstanding > 0 ? formatINR(s.outstanding) : "Nil"}
                    </td>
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

export default function PurchaseReport() {
  return (
    <RoleGate roles={["ADMIN", "ACCOUNTS", "PRODUCTION"]} redirectOnDeny>
      <PurchaseReportPage />
    </RoleGate>
  );
}
