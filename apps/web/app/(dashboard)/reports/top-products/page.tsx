"use client";

import { useMemo, useState } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useTopProductsReport } from "@/lib/queries/reports";
import { formatINR } from "@/lib/format";
import { currentFY, fyLabel } from "@/lib/financial-year";
import { FYSelector } from "../_components/FYSelector";
import { ExportCSVButton } from "../_components/ExportCSVButton";
import { cn } from "@/lib/utils";
import { RoleGate } from "@/components/shared/RoleGate";

const LIMIT_OPTIONS = ["10", "20", "50"];

function TopProductsReportPage() {
  const [fy, setFY] = useQueryState("fy", parseAsString.withDefault(currentFY()));
  const [limit, setLimit] = useState("10");

  const { data, isLoading, isError, refetch } = useTopProductsReport(fy, Number(limit));

  const csvRows = useMemo(() => (data?.products ?? []).map((p, i) => [
    i + 1, p.productName, p.hsnCode ?? "", p.unit, p.totalQty, p.totalValue, p.lineCount,
  ]), [data]);

  const products = data?.products ?? [];
  const totalValue = products.reduce((s, p) => s + p.totalValue, 0);
  const totalQty = products.reduce((s, p) => s + p.totalQty, 0);

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <FYSelector value={fy} onChange={setFY} />
      <Select value={limit} onValueChange={setLimit}>
        <SelectTrigger className="h-8 w-[100px] text-small">
          <SelectValue placeholder="Show" />
        </SelectTrigger>
        <SelectContent>
          {LIMIT_OPTIONS.map((l) => (
            <SelectItem key={l} value={l} className="text-small">Top {l}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ExportCSVButton
        filename={`top-products-${fy}`}
        headers={["Rank", "Product Name", "HSN Code", "Unit", "Total Qty", "Total Value", "Invoice Lines"]}
        rows={csvRows}
        disabled={isLoading}
      />
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Top Products" breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Top Products" }]} />
      <ErrorState description="Could not load top products report." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Top Products"
        description={data ? `${fyLabel(data.financialYear)} · ${products.length} products shown` : "Loading…"}
        breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Top Products" }]}
        actions={toolbarActions}
      />

      {/* KPI row */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[
            { label: "Products shown", value: String(products.length) },
            { label: "Total revenue", value: formatINR(totalValue) },
            { label: "Total units sold", value: totalQty.toLocaleString() },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
              <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">{label}</p>
              <p className="mt-1 text-h1 font-mono font-semibold tracking-tight text-[var(--color-foreground)]">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--color-border)]">
          <h2 className="text-h3">Product Ranking by Revenue</h2>
        </div>
        {isLoading ? (
          <div className="p-5 space-y-3">{[...Array(10)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-small">
              <thead>
                <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                  {["#", "Product Name", "HSN Code", "Total Qty", "Revenue", "Lines"].map((h, i) => (
                    <th key={h} className={cn(
                      "px-4 py-2.5 text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide",
                      i <= 2 ? "text-left" : "text-right",
                    )}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-small text-[var(--color-foreground-subtle)]">
                      No finalized invoices for this period.
                    </td>
                  </tr>
                ) : products.map((p, i) => (
                  <tr key={`${p.productName}-${i}`} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                    <td className="px-4 py-3 font-mono text-caption text-[var(--color-foreground-subtle)] w-10">{i + 1}</td>
                    <td className="px-4 py-3 font-medium max-w-[260px]">
                      <p className="truncate">{p.productName}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-caption text-[var(--color-foreground-muted)]">
                      {p.hsnCode ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {p.totalQty.toLocaleString()} {p.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium">{formatINR(p.totalValue)}</td>
                    <td className="px-4 py-3 text-right font-mono text-[var(--color-foreground-muted)]">{p.lineCount}</td>
                  </tr>
                ))}
              </tbody>
              {products.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[var(--color-border-strong)] bg-[var(--color-surface-muted)]">
                    <td className="px-4 py-3 font-semibold" colSpan={3}>Total</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {totalQty.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--color-primary)]">
                      {formatINR(totalValue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {products.reduce((s, p) => s + p.lineCount, 0)}
                    </td>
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

export default function TopProductsReport() {
  return (
    <RoleGate roles={["ADMIN", "ACCOUNTS", "SALES"]} redirectOnDeny>
      <TopProductsReportPage />
    </RoleGate>
  );
}
