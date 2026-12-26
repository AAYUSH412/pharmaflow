"use client";

import dynamic from "next/dynamic";
import {
  Building2, CreditCard, FileText, FlaskConical,
  Package, PackageSearch, Receipt, Users,
} from "lucide-react";

import { KPICard } from "@/components/shared/KPICard";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR } from "@/lib/format";
import {
  useDashboardStats,
  useFinancialSummary,
  useMonthlyRevenue,
} from "@/lib/queries/dashboard";
import { useMe } from "@/lib/queries/auth";
import { cn } from "@/lib/utils";
import type { FinancialSummary } from "@/types/dashboard";

const RevenueChart = dynamic(
  () => import("./_components/RevenueChart").then((m) => m.RevenueChart),
  { ssr: false, loading: () => <Skeleton className="h-52 w-full" /> }
);

// ─── Financial summary ────────────────────────────────────────────────────────
function SummaryRow({
  label,
  total,
  settled,
  outstanding,
  barColor,
}: {
  label: string;
  total: number;
  settled: number;
  outstanding: number;
  barColor: string;
}) {
  const pct = total > 0 ? Math.min((settled / total) * 100, 100) : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-small font-medium text-[var(--color-foreground)]">{label}</span>
        <span className="font-mono text-small text-[var(--color-foreground-muted)]">
          {formatINR(total)}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--color-surface-muted)]">
        <div className={cn("h-1.5 rounded-full", barColor)} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex items-center justify-between text-caption text-[var(--color-foreground-subtle)]">
        <span>Collected {formatINR(settled)}</span>
        <span className={outstanding > 0 ? "text-[var(--color-warning-foreground)]" : ""}>
          {outstanding > 0 ? `${formatINR(outstanding)} pending` : "Fully settled"}
        </span>
      </div>
    </div>
  );
}

function FinancialSummaryCard({
  data,
  isLoading,
}: {
  data: FinancialSummary | undefined;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <Skeleton className="h-5 w-32" />
        {[1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 font-semibold text-[var(--color-foreground)]">Financial Summary</h2>
        {data?.financialYear && (
          <span className="text-caption text-[var(--color-foreground-subtle)]">
            FY {data.financialYear}
          </span>
        )}
      </div>

      {data ? (
        <>
          <SummaryRow
            label="Receivables"
            total={data.receivables.totalInvoiced}
            settled={data.receivables.totalCollected}
            outstanding={data.receivables.outstanding}
            barColor="bg-[var(--color-primary)]"
          />
          <div className="h-px bg-[var(--color-border)]" />
          <SummaryRow
            label="Payables"
            total={data.payables.totalOrdered}
            settled={data.payables.totalPaid}
            outstanding={data.payables.outstanding}
            barColor="bg-[var(--color-warning)]"
          />
          <div className="grid grid-cols-2 gap-2 pt-1">
            {[
              { label: "Invoices", value: data.receivables.invoiceCount, icon: FileText },
              { label: "Receipts", value: data.receivables.receiptCount, icon: Receipt },
              { label: "POs", value: data.payables.poCount, icon: PackageSearch },
              { label: "Payments", value: data.payables.paymentCount, icon: CreditCard },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="flex items-center gap-1.5">
                <Icon size={12} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                <span className="text-caption text-[var(--color-foreground-muted)]">
                  {label}:{" "}
                  <span className="font-semibold text-[var(--color-foreground)]">{value}</span>
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="text-small text-[var(--color-foreground-muted)]">No financial data yet.</p>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { data: user, isLoading: userLoading, isError: userError } = useMe();
  const role = user?.role;
  const showKPIs = !userLoading && !userError && !!role;

  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: revenue, isLoading: revenueLoading } = useMonthlyRevenue();
  const { data: financial, isLoading: financialLoading } = useFinancialSummary();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-h1 font-semibold tracking-tight text-[var(--color-foreground)]">
          Dashboard
        </h1>
        <p className="mt-1 text-small text-[var(--color-foreground-muted)]">
          {role === "SALES"
            ? "Sales pipeline and receivables overview."
            : role === "PRODUCTION"
              ? "Production status, stock levels, and active batches."
              : role === "ACCOUNTS"
                ? "Financial overview — receivables, payables, and cash flow."
                : "Overview of your operations and financials."}
        </p>
      </div>

      {/* Row 1: Primary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {userLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <KPICard key={i} title="" value="" icon={Receipt} isLoading />
          ))
        ) : !showKPIs ? (
          Array.from({ length: 4 }).map((_, i) => (
            <KPICard key={i} title="" value="—" icon={Receipt} />
          ))
        ) : (
          <>
            {(role === "ADMIN" || role === "SALES" || role === "ACCOUNTS" || role === "VIEWER") && (
              <KPICard
                title="Total Receivables"
                value={stats ? formatINR(stats.totalReceivables) : "—"}
                icon={Receipt}
                href="/invoices"
                isLoading={statsLoading}
              />
            )}
            {(role === "ADMIN" || role === "SALES" || role === "ACCOUNTS" || role === "VIEWER") && (
              <KPICard
                title="Pending Invoices"
                value={stats ? String(stats.pendingInvoiceCount) : "—"}
                icon={FileText}
                iconClassName="bg-[var(--color-warning-tint)] [&>svg]:text-[var(--color-warning-foreground)]"
                href="/invoices"
                isLoading={statsLoading}
              />
            )}
            {(role === "ADMIN" || role === "PRODUCTION" || role === "VIEWER") && (
              <KPICard
                title="Low Stock Items"
                value={stats ? String(stats.lowStockCount) : "—"}
                icon={Package}
                iconClassName={
                  stats?.lowStockCount
                    ? "bg-[var(--color-danger-tint)] [&>svg]:text-[var(--color-danger-foreground)]"
                    : "bg-[var(--color-success-tint)] [&>svg]:text-[var(--color-success-foreground)]"
                }
                href="/raw-materials"
                isLoading={statsLoading}
              />
            )}
            {(role === "ADMIN" || role === "PRODUCTION" || role === "ACCOUNTS" || role === "VIEWER") && (
              <KPICard
                title="Active POs"
                value={stats ? String(stats.activePurchaseOrders) : "—"}
                icon={PackageSearch}
                iconClassName="bg-[var(--color-info-tint)] [&>svg]:text-[var(--color-info-foreground)]"
                href="/purchase-orders"
                isLoading={statsLoading}
              />
            )}
          </>
        )}
      </div>

      {/* Row 2: Secondary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {userLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <KPICard key={i} title="" value="" icon={CreditCard} isLoading />
          ))
        ) : !showKPIs ? (
          Array.from({ length: 4 }).map((_, i) => (
            <KPICard key={i} title="" value="—" icon={CreditCard} />
          ))
        ) : (
          <>
            {(role === "ADMIN" || role === "ACCOUNTS" || role === "VIEWER") && (
              <KPICard
                title="Total Payables"
                value={stats ? formatINR(stats.totalPayables) : "—"}
                icon={CreditCard}
                href="/purchase-orders"
                isLoading={statsLoading}
              />
            )}
            {(role === "ADMIN" || role === "PRODUCTION" || role === "VIEWER") && (
              <KPICard
                title="Batches In Progress"
                value={stats ? String(stats.batchesInProgress) : "—"}
                icon={FlaskConical}
                href="/batches"
                isLoading={statsLoading}
              />
            )}
            {(role === "ADMIN" || role === "SALES" || role === "VIEWER") && (
              <KPICard
                title="Active Customers"
                value={stats ? String(stats.totalCustomers) : "—"}
                icon={Users}
                href="/customers"
                isLoading={statsLoading}
              />
            )}
            {(role === "ADMIN" || role === "PRODUCTION" || role === "VIEWER") && (
              <KPICard
                title="Active Suppliers"
                value={stats ? String(stats.totalSuppliers) : "—"}
                icon={Building2}
                href="/suppliers"
                isLoading={statsLoading}
              />
            )}
          </>
        )}
      </div>

      {/* Row 3: Revenue chart + Financial summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueChart
            data={revenue?.data}
            financialYear={revenue?.financialYear}
            isLoading={revenueLoading}
          />
        </div>
        <FinancialSummaryCard data={financial} isLoading={financialLoading} />
      </div>

    </div>
  );
}
