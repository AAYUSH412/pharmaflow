"use client";

import { useMemo } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useGstReport } from "@/lib/queries/reports";
import { formatINR } from "@/lib/format";
import { currentFY, fyLabel, MONTHS } from "@/lib/financial-year";
import { FYSelector } from "../_components/FYSelector";
import { ExportCSVButton } from "../_components/ExportCSVButton";
import { RoleGate } from "@/components/shared/RoleGate";

function TableSkel({ rows = 5, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="p-5 space-y-3">
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {[...Array(cols)].map((_, j) => <Skeleton key={j} className="h-8 rounded" />)}
        </div>
      ))}
    </div>
  );
}

function GSTReportPage() {
  const [fy, setFY] = useQueryState("fy", parseAsString.withDefault(currentFY()));
  const [month, setMonth] = useQueryState("month", parseAsString.withDefault("all"));

  const { data, isLoading, isError, refetch } = useGstReport(fy, month === "all" ? undefined : month);

  // CSV rows for B2B
  const b2bCsvRows = useMemo(() => (data?.b2bSummary ?? []).map((r) => [
    r.gstin, r.customerName, r.invoiceCount, r.taxableValue, r.cgst, r.sgst, r.igst, r.total,
  ]), [data]);

  // CSV rows for HSN
  const hsnCsvRows = useMemo(() => (data?.hsnSummary ?? []).map((r) => [
    r.hsnCode, r.description, r.gstRate, r.totalQty, r.unit, r.taxableValue, r.cgst, r.sgst, r.igst,
  ]), [data]);

  const periodLabel = useMemo(() => {
    if (!data?.period) return "";
    const from = new Date(data.period.from);
    const to = new Date(data.period.to);
    return `${from.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} – ${to.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
  }, [data]);

  const toolbarActions = (
    <div className="flex items-center gap-2 flex-wrap">
      <FYSelector value={fy} onChange={setFY} />
      <Select value={month} onValueChange={setMonth}>
        <SelectTrigger className="h-8 w-[140px] text-small">
          <SelectValue placeholder="All months" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All months</SelectItem>
          {MONTHS.map((m) => (
            <SelectItem key={m.value} value={m.value} className="text-small">{m.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader
        title="GST Summary (GSTR1)"
        breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "GST" }]}
      />
      <ErrorState description="Could not load GST report." retry={refetch} />
    </div>
  );

  const totals = data?.totals;

  return (
    <div className="space-y-6">
      <PageHeader
        title="GST Summary — GSTR1"
        description={data ? `${fyLabel(data.financialYear)}${periodLabel ? ` · ${periodLabel}` : ""}` : "Loading…"}
        breadcrumb={[{ label: "Reports", href: "/reports" }, { label: "GST" }]}
        actions={toolbarActions}
      />

      {/* Totals row */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {[1,2,3,4,5].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : totals && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {[
            { label: "Invoices", value: totals.invoiceCount.toString() },
            { label: "Taxable Value", value: formatINR(totals.taxableValue) },
            { label: "CGST", value: formatINR(totals.cgst) },
            { label: "SGST", value: formatINR(totals.sgst) },
            { label: "IGST", value: formatINR(totals.igst) },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
              <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">{label}</p>
              <p className="mt-1 text-h3 font-mono font-semibold">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* B2C count notice */}
      {data && data.b2cCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--color-info-tint)] bg-[var(--color-info-tint)] px-4 py-2.5">
          <AlertCircle size={14} className="shrink-0 text-[var(--color-info-foreground)]" aria-hidden="true" />
          <p className="text-small text-[var(--color-info-foreground)]">
            <span className="font-semibold">{data.b2cCount} B2C invoice{data.b2cCount > 1 ? "s" : ""}</span>{" "}
            (no customer GSTIN) are not shown in the B2B table — include them in your GSTR1 B2C section.
          </p>
        </div>
      )}

      <Tabs defaultValue="b2b">
        <TabsList>
          <TabsTrigger value="b2b">
            B2B Summary
            {data && <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 text-caption font-medium">{data.b2bSummary.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="hsn">
            HSN-wise Summary
            {data && <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 text-caption font-medium">{data.hsnSummary.length}</span>}
          </TabsTrigger>
        </TabsList>

        {/* B2B tab */}
        <TabsContent value="b2b" className="mt-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
              <h2 className="text-h3">B2B Invoice Summary</h2>
              <ExportCSVButton
                filename={`gst-b2b-${fy}${month !== "all" ? `-m${month}` : ""}`}
                headers={["GSTIN", "Customer Name", "Invoice Count", "Taxable Value", "CGST", "SGST", "IGST", "Total"]}
                rows={b2bCsvRows}
                disabled={isLoading}
              />
            </div>
            {isLoading ? <TableSkel rows={5} cols={7} /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-small">
                  <thead>
                    <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                      {["GSTIN", "Party Name", "Inv.", "Taxable Value", "CGST", "SGST", "IGST", "Total"].map((h, i) => (
                        <th key={h} className={`px-4 py-2.5 text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide whitespace-nowrap ${i < 2 ? "text-left" : "text-right"}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {(data?.b2bSummary ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-small text-[var(--color-foreground-subtle)]">
                          No B2B invoices for this period.
                        </td>
                      </tr>
                    ) : (data?.b2bSummary ?? []).map((row) => (
                      <tr key={row.gstin} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                        <td className="px-4 py-2.5 font-mono text-caption">{row.gstin}</td>
                        <td className="px-4 py-2.5 font-medium max-w-[180px] truncate">{row.customerName}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.invoiceCount}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatINR(row.taxableValue)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.cgst > 0 ? formatINR(row.cgst) : "—"}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.sgst > 0 ? formatINR(row.sgst) : "—"}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.igst > 0 ? formatINR(row.igst) : "—"}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">{formatINR(row.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                  {data && data.b2bSummary.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 border-[var(--color-border-strong)] bg-[var(--color-surface-muted)]">
                        <td className="px-4 py-3 font-semibold" colSpan={2}>Total</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{totals?.invoiceCount}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{formatINR(totals?.taxableValue ?? 0)}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{formatINR(totals?.cgst ?? 0)}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{formatINR(totals?.sgst ?? 0)}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{formatINR(totals?.igst ?? 0)}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--color-primary)]">{formatINR((totals?.taxableValue ?? 0) + (totals?.cgst ?? 0) + (totals?.sgst ?? 0) + (totals?.igst ?? 0))}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        </TabsContent>

        {/* HSN tab */}
        <TabsContent value="hsn" className="mt-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
              <h2 className="text-h3">HSN-wise Summary</h2>
              <ExportCSVButton
                filename={`gst-hsn-${fy}${month !== "all" ? `-m${month}` : ""}`}
                headers={["HSN Code", "Description", "GST Rate %", "Total Qty", "Unit", "Taxable Value", "CGST", "SGST", "IGST"]}
                rows={hsnCsvRows}
                disabled={isLoading}
              />
            </div>
            {isLoading ? <TableSkel rows={5} cols={8} /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-small">
                  <thead>
                    <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                      {["HSN Code", "Description", "Rate %", "Qty", "Taxable Value", "CGST", "SGST", "IGST"].map((h, i) => (
                        <th key={h} className={`px-4 py-2.5 text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide whitespace-nowrap ${i < 2 ? "text-left" : "text-right"}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {(data?.hsnSummary ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-small text-[var(--color-foreground-subtle)]">
                          No HSN data for this period.
                        </td>
                      </tr>
                    ) : (data?.hsnSummary ?? []).map((row) => (
                      <tr key={row.hsnCode} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                        <td className="px-4 py-2.5 font-mono text-caption font-medium">{row.hsnCode}</td>
                        <td className="px-4 py-2.5 max-w-[200px] truncate">{row.description}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.gstRate}%</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.totalQty.toLocaleString()} {row.unit}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatINR(row.taxableValue)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.cgst > 0 ? formatINR(row.cgst) : "—"}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.sgst > 0 ? formatINR(row.sgst) : "—"}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{row.igst > 0 ? formatINR(row.igst) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function GSTReport() {
  return (
    <RoleGate roles={["ADMIN", "ACCOUNTS"]} redirectOnDeny>
      <GSTReportPage />
    </RoleGate>
  );
}
