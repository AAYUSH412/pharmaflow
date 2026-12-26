"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, BellDot, Zap } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR, formatRelative } from "@/lib/format";
import { useDashboardAlerts } from "@/lib/queries/dashboard";
import { useMe } from "@/lib/queries/auth";
import { cn } from "@/lib/utils";
import type {
  ExpiringQuotation,
  ApproachingInvoice,
  StuckBatch,
  CreditLimitExceededCustomer,
  EquipmentAlert,
  OverdueDeliveryPO,
  StalledBatch,
  LowYieldBatch,
  ExpiredDocument,
} from "@/types/dashboard";

// ─── Types ────────────────────────────────────────────────────────────────────
type AlertVariant = "danger" | "warning";

interface AlertSection {
  key: string;
  label: string;
  count: number;
  variant: AlertVariant;
  items: Array<{ id: string; text: string; sub: string; href: string }>;
}

// ─── Section card ─────────────────────────────────────────────────────────────
function AlertSectionCard({
  section,
  onNavigate,
}: {
  section: AlertSection;
  onNavigate: (href: string) => void;
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
          {section.label}
        </span>
        <span
          className={cn(
            "rounded px-1.5 text-micro font-semibold",
            section.variant === "danger"
              ? "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]"
              : "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",
          )}
        >
          {section.count}
        </span>
      </div>
      <ul className="space-y-1">
        {section.items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onNavigate(item.href)}
              className="cursor-pointer group w-full rounded-lg border border-transparent px-3 py-2 text-left transition-colors hover:border-[var(--color-border)] hover:bg-[var(--color-surface-muted)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-small font-medium text-[var(--color-foreground)]">
                    {item.text}
                  </p>
                  <p className="text-caption text-[var(--color-foreground-subtle)]">
                    {item.sub}
                  </p>
                </div>
                <ArrowRight
                  size={12}
                  className="mt-0.5 shrink-0 text-[var(--color-foreground-subtle)] opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function AlertsPage() {
  const router = useRouter();
  const { data: user } = useMe();
  const { data, isLoading } = useDashboardAlerts();
  const role = user?.role;

  const canSeeLowStock = role === "ADMIN" || role === "PRODUCTION";
  const canSeeOverdue = role === "ADMIN" || role === "SALES" || role === "ACCOUNTS";
  const canSeeStalePOs = role === "ADMIN" || role === "PRODUCTION" || role === "ACCOUNTS";
  const canSeeQuotations = role === "ADMIN" || role === "SALES";
  const canSeeApproaching = role === "ADMIN" || role === "SALES" || role === "ACCOUNTS";
  const canSeeStuckBatches = role === "ADMIN" || role === "PRODUCTION";
  const canSeeCreditLimit = role === "ADMIN" || role === "SALES" || role === "ACCOUNTS";
  const canSeeEquipment = role === "ADMIN" || role === "PRODUCTION";
  const canSeeDelivery = role === "ADMIN" || role === "PRODUCTION" || role === "ACCOUNTS";

  const sections: AlertSection[] = [];

  if (data) {
    if (canSeeEquipment && data.calibrationOverdue.length > 0) {
      sections.push({
        key: "calibrationOverdue",
        label: "Calibration Overdue",
        count: data.calibrationOverdue.length,
        variant: "danger",
        items: (data.calibrationOverdue as EquipmentAlert[]).map((e) => ({
          id: e.id,
          text: `${e.name} (${e.code})`,
          sub: `${e.daysOverdue}d overdue${e.location ? ` · ${e.location}` : ""}`,
          href: `/equipment/${e.id}`,
        })),
      });
    }
    if (canSeeEquipment && data.maintenanceOverdue.length > 0) {
      sections.push({
        key: "maintenanceOverdue",
        label: "Maintenance Overdue",
        count: data.maintenanceOverdue.length,
        variant: "danger",
        items: (data.maintenanceOverdue as EquipmentAlert[]).map((e) => ({
          id: e.id,
          text: `${e.name} (${e.code})`,
          sub: `${e.daysOverdue}d overdue${e.location ? ` · ${e.location}` : ""}`,
          href: `/equipment/${e.id}`,
        })),
      });
    }
    if (canSeeOverdue && data.overdueInvoices.length > 0) {
      sections.push({
        key: "overdueInvoices",
        label: "Overdue Invoices",
        count: data.overdueInvoices.length,
        variant: "danger",
        items: data.overdueInvoices.map((inv) => ({
          id: inv.id,
          text: `${inv.invoiceNumber} · ${inv.customer.name}`,
          sub: `${formatINR(inv.outstanding)} · ${inv.daysOverdue}d overdue`,
          href: `/invoices/${inv.id}`,
        })),
      });
    }
    if (canSeeCreditLimit && data.creditLimitExceeded.length > 0) {
      sections.push({
        key: "creditLimitExceeded",
        label: "Credit Limit Exceeded",
        count: data.creditLimitExceeded.length,
        variant: "danger",
        items: (data.creditLimitExceeded as CreditLimitExceededCustomer[]).map((c) => ({
          id: c.id,
          text: c.name,
          sub: `${formatINR(c.outstanding)} outstanding · ${formatINR(c.excess)} over limit`,
          href: `/customers/${c.id}`,
        })),
      });
    }
    if ((data.expiredDocuments ?? []).length > 0) {
      sections.push({
        key: "expiredDocuments",
        label: "Expired Documents",
        count: (data.expiredDocuments ?? []).length,
        variant: "danger",
        items: (data.expiredDocuments as ExpiredDocument[]).map((doc) => ({
          id: doc.id,
          text: doc.name,
          sub: `${doc.type} · expired ${doc.daysExpired}d ago`,
          href: "/documents",
        })),
      });
    }
    if (canSeeDelivery && (data.deliveryOverduePOs ?? []).length > 0) {
      sections.push({
        key: "deliveryOverdue",
        label: "Delivery Overdue",
        count: (data.deliveryOverduePOs ?? []).length,
        variant: "danger",
        items: (data.deliveryOverduePOs as OverdueDeliveryPO[]).map((po) => ({
          id: po.id,
          text: `${po.poNumber} · ${po.supplier.name}`,
          sub: `${po.status.replace("_", " ")} · ${po.daysOverdue}d late`,
          href: `/purchase-orders/${po.id}`,
        })),
      });
    }
    if (canSeeLowStock && data.lowStock.length > 0) {
      sections.push({
        key: "lowStock",
        label: "Low Stock",
        count: data.lowStock.length,
        variant: "danger",
        items: data.lowStock.map((m) => ({
          id: m.id,
          text: m.name,
          sub: `${m.currentStock} ${m.unit} — needs ${m.deficit} more`,
          href: `/raw-materials/${m.id}`,
        })),
      });
    }
    if (canSeeEquipment && data.calibrationApproaching.length > 0) {
      sections.push({
        key: "calibrationApproaching",
        label: "Calibration Due Soon",
        count: data.calibrationApproaching.length,
        variant: "warning",
        items: (data.calibrationApproaching as EquipmentAlert[]).map((e) => ({
          id: e.id,
          text: `${e.name} (${e.code})`,
          sub: `Due in ${e.daysUntilDue}d${e.location ? ` · ${e.location}` : ""}`,
          href: `/equipment/${e.id}`,
        })),
      });
    }
    if (canSeeApproaching && data.approachingInvoices.length > 0) {
      sections.push({
        key: "approachingInvoices",
        label: "Invoices Due Soon",
        count: data.approachingInvoices.length,
        variant: "warning",
        items: (data.approachingInvoices as ApproachingInvoice[]).map((inv) => ({
          id: inv.id,
          text: `${inv.invoiceNumber} · ${inv.customer.name}`,
          sub: `${formatINR(inv.outstanding)} due in ${inv.daysUntilDue}d`,
          href: `/invoices/${inv.id}`,
        })),
      });
    }
    if (canSeeStalePOs && data.stalePOs.length > 0) {
      sections.push({
        key: "stalePOs",
        label: "Stale POs",
        count: data.stalePOs.length,
        variant: "warning",
        items: data.stalePOs.map((po) => ({
          id: po.id,
          text: `${po.poNumber} · ${po.supplier.name}`,
          sub: `${po.status} · ${formatRelative(po.updatedAt)}`,
          href: `/purchase-orders/${po.id}`,
        })),
      });
    }
    if (canSeeQuotations && data.expiringQuotations.length > 0) {
      sections.push({
        key: "expiringQuotations",
        label: "Quotations Expiring Soon",
        count: data.expiringQuotations.length,
        variant: "warning",
        items: (data.expiringQuotations as ExpiringQuotation[]).map((q) => ({
          id: q.id,
          text: `${q.quotationNumber} · ${q.customer.name}`,
          sub: `Expires in ${q.daysLeft}d`,
          href: `/quotations/${q.id}`,
        })),
      });
    }
    if (canSeeStuckBatches && data.stuckBatches.length > 0) {
      sections.push({
        key: "stuckBatches",
        label: "Batches Stuck in QC",
        count: data.stuckBatches.length,
        variant: "warning",
        items: (data.stuckBatches as StuckBatch[]).map((b) => ({
          id: b.id,
          text: `${b.batchNumber} · ${b.formulation.name}`,
          sub: `QC ${b.qcStatus} · stuck ${b.daysStuck}d`,
          href: `/batches/${b.id}`,
        })),
      });
    }
    if (canSeeStuckBatches && (data.stalledBatches ?? []).length > 0) {
      sections.push({
        key: "stalledBatches",
        label: "Production Stalled",
        count: (data.stalledBatches ?? []).length,
        variant: "warning",
        items: (data.stalledBatches as StalledBatch[]).map((b) => ({
          id: b.id,
          text: `${b.batchNumber} · ${b.formulation.name}`,
          sub: `In Progress · stalled ${b.daysStalled}d`,
          href: `/batches/${b.id}`,
        })),
      });
    }
    if (canSeeStuckBatches && (data.lowYieldBatches ?? []).length > 0) {
      sections.push({
        key: "lowYieldBatches",
        label: "Low Yield Batches",
        count: (data.lowYieldBatches ?? []).length,
        variant: "warning",
        items: (data.lowYieldBatches as LowYieldBatch[]).map((b) => ({
          id: b.id,
          text: `${b.batchNumber} · ${b.formulation.name}`,
          sub: `Yield ${b.yieldPct}% (${b.actualQty} of ${b.plannedQty})`,
          href: `/batches/${b.id}`,
        })),
      });
    }
    if (data.expiringDocuments.length > 0) {
      sections.push({
        key: "expiring",
        label: "Documents Expiring Soon",
        count: data.expiringDocuments.length,
        variant: "warning",
        items: data.expiringDocuments.map((doc) => {
          const daysLeft = Math.ceil(
            (new Date(doc.expiresAt).getTime() - Date.now()) / 86400000,
          );
          return {
            id: doc.id,
            text: doc.name,
            sub: `${doc.type} · expires in ${daysLeft}d`,
            href: "/documents",
          };
        }),
      });
    }
  }

  const totalCount = sections.reduce((s, sec) => s + sec.count, 0);
  const dangerCount = sections.filter((s) => s.variant === "danger").reduce((s, sec) => s + sec.count, 0);
  const warningCount = sections.filter((s) => s.variant === "warning").reduce((s, sec) => s + sec.count, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts"
        description="All active alerts across your operations, compliance, and financials."
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
              <Skeleton className="h-4 w-32" />
              {[1, 2, 3].map((j) => (
                <div key={j} className="space-y-1.5">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : totalCount === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-success-tint)]">
            <Zap size={22} className="text-[var(--color-success-foreground)]" aria-hidden="true" />
          </div>
          <p className="text-h3 font-semibold text-[var(--color-foreground)]">All clear</p>
          <p className="text-small text-[var(--color-foreground-muted)]">
            No active alerts across all modules.
          </p>
        </div>
      ) : (
        <>
          {/* Summary chips */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1">
              <BellDot size={13} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
              <span className="text-small font-medium text-[var(--color-foreground)]">
                {totalCount} total
              </span>
            </div>
            {dangerCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-full bg-[var(--color-danger-tint)] px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-danger)]" aria-hidden="true" />
                <span className="text-small font-medium text-[var(--color-danger-foreground)]">
                  {dangerCount} critical
                </span>
              </div>
            )}
            {warningCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-full bg-[var(--color-warning-tint)] px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-warning)]" aria-hidden="true" />
                <span className="text-small font-medium text-[var(--color-warning-foreground)]">
                  {warningCount} warnings
                </span>
              </div>
            )}
          </div>

          {/* Alert sections grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map((section) => (
              <AlertSectionCard
                key={section.key}
                section={section}
                onNavigate={(href) => router.push(href)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
