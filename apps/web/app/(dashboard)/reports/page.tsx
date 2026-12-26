"use client";

import { useRouter } from "next/navigation";
import {
  BarChart3, ChevronRight, FlaskConical, Layers, Package, Receipt, ShoppingCart, Users,
} from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import type { Role } from "@/lib/constants";

interface ReportCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
  roles: Role[];
  badge?: string;
  onClick: () => void;
}

function ReportCard({ icon, title, description, badge, onClick }: ReportCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left cursor-pointer rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-5 hover:border-[var(--color-border-strong)] hover:shadow-sm transition-all duration-75 focus-visible:outline-2 focus-visible:outline-[var(--color-ring)] focus-visible:outline-offset-2"
    >
      <div className="flex items-start justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary-tint)] text-[var(--color-primary)]">
          {icon}
        </div>
        <ChevronRight
          size={16}
          className="text-[var(--color-foreground-subtle)] group-hover:text-[var(--color-foreground-muted)] transition-colors mt-0.5"
          aria-hidden="true"
        />
      </div>
      <div className="mt-3 space-y-1">
        <div className="flex items-center gap-2">
          <h3 className="text-h3">{title}</h3>
          {badge && (
            <span className="rounded-full bg-[var(--color-info-tint)] px-2 py-0.5 text-micro font-medium text-[var(--color-info-foreground)]">
              {badge}
            </span>
          )}
        </div>
        <p className="text-small text-[var(--color-foreground-muted)]">{description}</p>
      </div>
    </button>
  );
}

const REPORT_CONFIG = [
  {
    href: "/reports/revenue",
    title: "Revenue Report",
    description: "Monthly revenue, GST breakdown, and invoice summary for the financial year.",
    icon: <BarChart3 size={20} aria-hidden="true" />,
    roles: ["ADMIN", "ACCOUNTS"] as Role[],
    badge: "GSTR",
  },
  {
    href: "/reports/gst",
    title: "GST Summary (GSTR1)",
    description: "B2B invoice summary, HSN-wise tax breakup formatted for GSTR1 filing.",
    icon: <Receipt size={20} aria-hidden="true" />,
    roles: ["ADMIN", "ACCOUNTS"] as Role[],
    badge: "GSTR1",
  },
  {
    href: "/reports/top-customers",
    title: "Top Customers",
    description: "Customers ranked by invoice value with outstanding balance tracking.",
    icon: <Users size={20} aria-hidden="true" />,
    roles: ["ADMIN", "ACCOUNTS", "SALES"] as Role[],
  },
  {
    href: "/reports/top-products",
    title: "Top Products",
    description: "Products ranked by revenue with quantity and HSN code details.",
    icon: <Package size={20} aria-hidden="true" />,
    roles: ["ADMIN", "ACCOUNTS", "SALES"] as Role[],
  },
  {
    href: "/reports/stock",
    title: "Stock Summary",
    description: "Current inventory levels, stock value, and low-stock / critical alerts.",
    icon: <Layers size={20} aria-hidden="true" />,
    roles: ["ADMIN", "ACCOUNTS", "PRODUCTION"] as Role[],
  },
  {
    href: "/reports/purchase",
    title: "Purchase Summary",
    description: "Monthly purchase order trends and top supplier breakdown.",
    icon: <ShoppingCart size={20} aria-hidden="true" />,
    roles: ["ADMIN", "ACCOUNTS", "PRODUCTION"] as Role[],
  },
  {
    href: "/reports/batch-production",
    title: "Batch Production",
    description: "Formulation-wise batch output, QC pass rates, and yield efficiency.",
    icon: <FlaskConical size={20} aria-hidden="true" />,
    roles: ["ADMIN", "ACCOUNTS", "PRODUCTION"] as Role[],
  },
];

export default function ReportsHubPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Financial, sales, stock, and production reports for the current financial year."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {REPORT_CONFIG.map((report) => (
          <RoleGate
            key={report.href}
            roles={report.roles}
            fallback={
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-5 py-5 opacity-50">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-surface-muted)] text-[var(--color-foreground-subtle)]">
                  {report.icon}
                </div>
                <div className="mt-3 space-y-1">
                  <h3 className="text-h3 text-[var(--color-foreground-muted)]">{report.title}</h3>
                  <p className="text-small text-[var(--color-foreground-subtle)]">Access restricted</p>
                </div>
              </div>
            }
          >
            <ReportCard
              {...report}
              roles={[...report.roles]}
              onClick={() => router.push(report.href)}
            />
          </RoleGate>
        ))}
      </div>
    </div>
  );
}
