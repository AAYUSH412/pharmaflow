"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { parseAsString, useQueryState } from "nuqs";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { useRevenueReport } from "@/lib/queries/reports";
import { formatINR } from "@/lib/format";
import { currentFY, fyLabel } from "@/lib/financial-year";
import { FYSelector } from "../_components/FYSelector";
import { ExportCSVButton } from "../_components/ExportCSVButton";
import { RoleGate } from "@/components/shared/RoleGate";

const RevenueBarChart = dynamic(
  () => import("../_components/RevenueBarChart").then((m) => m.RevenueBarChart),
  { ssr: false, loading: () => <ChartSkeleton /> }
);

function ChartSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-[280px] w-full rounded-lg" />
    </div>
  );
}

function RevenueReportPage() {
  const [fy, setFY] = useQueryState("fy", parseAsString.withDefault(currentFY()));
  const { data, isLoading, isError, refetch } = useRevenueReport(fy);

  const csvRows = useMemo(() => (data?.monthly ?? []).map((m) => [
    m.monthName, m.invoiceCount, m.subtotal, m.gstAmount, m.totalAmount,
  ]), [data]);

  const chartData = useMemo(() => (data?.monthly ?? []).map((m) => ({
    name: m.monthName,
    Subtotal: m.subtotal,
    "GST Amount": m.gstAmount,
  })), [data]);

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <FYSelector value={fy} onChange={setFY} />
      <ExportCSVButton
        filename={`revenue-${fy}`}
        headers={["Month", "Invoice Count", "Subtotal", "GST Amount", "Total Amount"]}
        rows={csvRows}
        disabled={isLoading}
      />
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Revenue Report" breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Revenue" }]} />
      <ErrorState description="Could not load revenue report." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Revenue Report"
        description={data ? `${fyLabel(data.financialYear)} · ${data.totals.invoiceCount} invoices` : "Loading…"}
        breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Revenue" }]}
        actions={toolbarActions}
      />

      {/* KPI row */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : data && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: "Total Invoiced", value: formatINR(data.totals.totalAmount), muted: false },
            { label: "Taxable Value", value: formatINR(data.totals.subtotal), muted: true },
            { label: "Total GST", value: formatINR(data.totals.gstAmount), muted: true },
            { label: "Invoice Count", value: data.totals.invoiceCount.toLocaleString(), muted: true },
          ].map(({ label, value, muted }) => (
            <div key={label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
              <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">{label}</p>
              <p className={`mt-1 text-h1 font-mono font-semibold tracking-tight ${muted ? "text-[var(--color-foreground)]" : "text-[var(--color-primary)]"}`}>
                {value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Bar chart */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-5">
        <h2 className="text-h3 mb-4">Monthly Revenue</h2>
        {isLoading ? <ChartSkeleton /> : <RevenueBarChart data={chartData} />}
      </div>

      {/* Monthly table */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
          <h2 className="text-h3">Monthly Breakdown</h2>
        </div>
        {isLoading ? (
          <div className="p-5 space-y-3">{[...Array(12)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-small">
              <thead>
                <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                  {["Month", "Invoices", "Taxable Value", "GST Amount", "Total Amount"].map((h, i) => (
                    <th
                      key={h}
                      className={`px-4 py-2.5 text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide ${i === 0 ? "text-left" : "text-right"}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {(data?.monthly ?? []).map((m) => (
                  <tr key={m.month} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                    <td className="px-4 py-3 font-medium">{m.monthName}</td>
                    <td className="px-4 py-3 text-right font-mono">{m.invoiceCount}</td>
                    <td className="px-4 py-3 text-right font-mono">{m.subtotal > 0 ? formatINR(m.subtotal) : "—"}</td>
                    <td className="px-4 py-3 text-right font-mono">{m.gstAmount > 0 ? formatINR(m.gstAmount) : "—"}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium">{m.totalAmount > 0 ? formatINR(m.totalAmount) : "—"}</td>
                  </tr>
                ))}
              </tbody>
              {data && (
                <tfoot>
                  <tr className="border-t-2 border-[var(--color-border-strong)] bg-[var(--color-surface-muted)]">
                    <td className="px-4 py-3 font-semibold">Total</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{data.totals.invoiceCount}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{formatINR(data.totals.subtotal)}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{formatINR(data.totals.gstAmount)}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--color-primary)]">{formatINR(data.totals.totalAmount)}</td>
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

export default function RevenueReport() {
  return (
    <RoleGate roles={["ADMIN", "ACCOUNTS"]} redirectOnDeny>
      <RevenueReportPage />
    </RoleGate>
  );
}
