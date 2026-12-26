"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsString, useQueryState } from "nuqs";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useTopCustomersReport } from "@/lib/queries/reports";
import { formatINR } from "@/lib/format";
import { currentFY, fyLabel } from "@/lib/financial-year";
import { FYSelector } from "../_components/FYSelector";
import { ExportCSVButton } from "../_components/ExportCSVButton";
import { cn } from "@/lib/utils";
import { RoleGate } from "@/components/shared/RoleGate";

const LIMIT_OPTIONS = ["10", "20", "50"];

function OutstandingCell({ outstanding }: { outstanding: number }) {
  if (outstanding <= 0) {
    return <span className="font-mono text-small text-[var(--color-success-foreground)]">Nil</span>;
  }
  if (outstanding > 100000) {
    return <span className="font-mono text-small font-medium text-[var(--color-danger-foreground)]">{formatINR(outstanding)}</span>;
  }
  return <span className="font-mono text-small text-[var(--color-warning-foreground)]">{formatINR(outstanding)}</span>;
}

function TopCustomersReportPage() {
  const router = useRouter();
  const [fy, setFY] = useQueryState("fy", parseAsString.withDefault(currentFY()));
  const [limit, setLimit] = useState("10");

  const { data, isLoading, isError, refetch } = useTopCustomersReport(fy, Number(limit));

  const csvRows = useMemo(() => (data?.customers ?? []).map((c, i) => [
    i + 1, c.customer.name, c.customer.city ?? "", c.invoiceCount,
    c.totalInvoiced, c.totalPaid, c.outstanding,
  ]), [data]);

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
        filename={`top-customers-${fy}`}
        headers={["Rank", "Customer Name", "City", "Invoices", "Total Invoiced", "Total Paid", "Outstanding"]}
        rows={csvRows}
        disabled={isLoading}
      />
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Top Customers" breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Top Customers" }]} />
      <ErrorState description="Could not load top customers report." retry={refetch} />
    </div>
  );

  const customers = data?.customers ?? [];
  const totalInvoiced = customers.reduce((s, c) => s + c.totalInvoiced, 0);
  const totalOutstanding = customers.reduce((s, c) => s + c.outstanding, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Top Customers"
        description={data ? `${fyLabel(data.financialYear)} · ${customers.length} customers shown` : "Loading…"}
        breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "Top Customers" }]}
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
            { label: "Customers shown", value: String(customers.length) },
            { label: "Total invoiced", value: formatINR(totalInvoiced) },
            { label: "Total outstanding", value: formatINR(totalOutstanding), highlight: totalOutstanding > 0 },
          ].map(({ label, value, highlight }) => (
            <div key={label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
              <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">{label}</p>
              <p className={cn(
                "mt-1 text-h1 font-mono font-semibold tracking-tight",
                highlight ? "text-[var(--color-danger-foreground)]" : "text-[var(--color-foreground)]",
              )}>
                {value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--color-border)]">
          <h2 className="text-h3">Customer Ranking by Invoice Value</h2>
        </div>
        {isLoading ? (
          <div className="p-5 space-y-3">{[...Array(10)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-small">
              <thead>
                <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                  {["#", "Customer", "City", "Invoices", "Total Invoiced", "Total Paid", "Outstanding"].map((h, i) => (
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
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-small text-[var(--color-foreground-subtle)]">
                      No finalized invoices for this period.
                    </td>
                  </tr>
                ) : customers.map((c, i) => (
                  <tr
                    key={c.customer.id}
                    className="hover:bg-[var(--color-surface-muted)] transition-colors cursor-pointer"
                    onClick={() => router.push(`/customers/${c.customer.id}`)}
                  >
                    <td className="px-4 py-3 font-mono text-caption text-[var(--color-foreground-subtle)] w-10">
                      {i + 1}
                    </td>
                    <td className="px-4 py-3 font-medium">{c.customer.name}</td>
                    <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{c.customer.city ?? "—"}</td>
                    <td className="px-4 py-3 text-right font-mono">{c.invoiceCount}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium">{formatINR(c.totalInvoiced)}</td>
                    <td className="px-4 py-3 text-right font-mono">{formatINR(c.totalPaid)}</td>
                    <td className="px-4 py-3 text-right">
                      <OutstandingCell outstanding={c.outstanding} />
                    </td>
                  </tr>
                ))}
              </tbody>
              {customers.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[var(--color-border-strong)] bg-[var(--color-surface-muted)]">
                    <td className="px-4 py-3 font-semibold" colSpan={3}>Total</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {customers.reduce((s, c) => s + c.invoiceCount, 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--color-primary)]">
                      {formatINR(totalInvoiced)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatINR(customers.reduce((s, c) => s + c.totalPaid, 0))}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--color-danger-foreground)]">
                      {formatINR(totalOutstanding)}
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

export default function TopCustomersReport() {
  return (
    <RoleGate roles={["ADMIN", "ACCOUNTS", "SALES"]} redirectOnDeny>
      <TopCustomersReportPage />
    </RoleGate>
  );
}
