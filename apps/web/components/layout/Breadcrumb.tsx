"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

const ROUTE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  suppliers: "Suppliers",
  customers: "Customers",
  inquiries: "Inquiries",
  quotations: "Quotations",
  invoices: "Invoices",
  "purchase-orders": "Purchase Orders",
  payments: "Payments",
  "raw-materials": "Raw Materials",
  products: "Products",
  formulations: "Formulations",
  batches: "Batches",
  equipment: "Equipment",
  packaging: "Packaging",
  documents: "Documents",
  reports: "Reports",
  "audit-logs": "Audit Logs",
  users: "Users",
  settings: "Settings",
  "low-stock": "Low Stock",
  expiring: "Expiring",
  revenue: "Revenue",
  gst: "GST",
  "top-customers": "Top Customers",
  "top-products": "Top Products",
  stock: "Stock",
  purchase: "Purchase",
  "batch-production": "Batch Production",
  new: "New",
  edit: "Edit",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function segmentLabel(seg: string): string {
  if (UUID_RE.test(seg) || /^\d+$/.test(seg)) return "Detail";
  return ROUTE_LABELS[seg] ?? seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, " ");
}

export function Breadcrumb() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  if (segments.length === 0) return null;

  const crumbs = segments.map((seg, i) => ({
    label: segmentLabel(seg),
    href: "/" + segments.slice(0, i + 1).join("/"),
    isLast: i === segments.length - 1,
  }));

  // Single segment — just the page title, no navigation
  if (crumbs.length === 1) {
    return (
      <nav aria-label="Breadcrumb">
        <span className="text-small font-medium text-[var(--color-foreground)]">
          {crumbs[0].label}
        </span>
      </nav>
    );
  }

  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-1">
        {crumbs.map((crumb) => (
          <Fragment key={crumb.href}>
            <li>
              {crumb.isLast ? (
                <span
                  aria-current="page"
                  className="text-small font-medium text-[var(--color-foreground)]"
                >
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="text-small text-[var(--color-foreground-muted)] transition-colors duration-75 hover:text-[var(--color-foreground)]"
                >
                  {crumb.label}
                </Link>
              )}
            </li>
            {!crumb.isLast && (
              <ChevronRight
                size={12}
                aria-hidden="true"
                className="text-[var(--color-foreground-subtle)]"
              />
            )}
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
