"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  Activity,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatRelative } from "@/lib/format";
import { useAuditLogs } from "@/lib/queries/audit-logs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AuditLogEntry } from "@/types/audit-log";

// Map backend entityType strings to frontend routes
const ENTITY_ROUTES: Record<string, string> = {
  Invoice: "invoices",
  Quotation: "quotations",
  PurchaseOrder: "purchase-orders",
  purchase_order: "purchase-orders",
  Customer: "customers",
  Supplier: "suppliers",
  Inquiry: "inquiries",
  BatchRecord: "batches",
  RawMaterial: "raw-materials",
  Payment: "payments",
  Formulation: "formulations",
  Equipment: "equipment",
  Document: "documents",
  PackagingApproval: "packaging",
  Product: "products",
};

// ─── Action config ────────────────────────────────────────────────────────────
const ACTION_CONFIG: Record<
  string,
  { icon: typeof Plus; colorClass: string; label: string }
> = {
  CREATE: {
    icon: Plus,
    colorClass: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",
    label: "created",
  },
  UPDATE: {
    icon: Pencil,
    colorClass: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",
    label: "updated",
  },
  DELETE: {
    icon: Trash2,
    colorClass: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]",
    label: "deleted",
  },
  STATUS_CHANGE: {
    icon: ArrowRight,
    colorClass: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",
    label: "updated status of",
  },
};

function getActionConfig(action: string) {
  return (
    ACTION_CONFIG[action.toUpperCase()] ?? {
      icon: Activity,
      colorClass: "bg-[var(--color-surface-muted)] text-[var(--color-foreground-muted)]",
      label: action.toLowerCase(),
    }
  );
}

function userName(entry: AuditLogEntry): string {
  if (!entry.user) return "System";
  const { firstName, lastName, email } = entry.user;
  if (firstName || lastName) return `${firstName ?? ""} ${lastName ?? ""}`.trim();
  return email;
}

// ─── Single entry ─────────────────────────────────────────────────────────────
function AuditEntry({ entry, showEntityLink }: { entry: AuditLogEntry; showEntityLink: boolean }) {
  const [showChanges, setShowChanges] = useState(false);
  const config = getActionConfig(entry.action);
  const Icon = config.icon;
  const hasChanges = entry.changes && Object.keys(entry.changes).length > 0;

  return (
    <div className="relative flex gap-3">
      {/* Timeline dot */}
      <div className="flex flex-col items-center">
        <div
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
            config.colorClass,
          )}
        >
          <Icon size={13} aria-hidden="true" />
        </div>
        <div className="mt-1 w-px flex-1 bg-[var(--color-border)]" />
      </div>

      {/* Content */}
      <div className="pb-5 min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-small text-[var(--color-foreground)]">
            <span className="font-medium">{userName(entry)}</span>{" "}
            <span className="text-[var(--color-foreground-muted)]">{config.label} this record</span>
          </p>
          {showEntityLink && ENTITY_ROUTES[entry.entityType] && (
            <Link
              href={`/${ENTITY_ROUTES[entry.entityType]}/${entry.entityId}`}
              className="shrink-0 flex items-center gap-0.5 text-caption text-[var(--color-primary)] hover:underline"
            >
              Open <ExternalLink size={10} aria-hidden="true" />
            </Link>
          )}
        </div>
        <p className="mt-0.5 text-caption text-[var(--color-foreground-subtle)]">
          {formatRelative(entry.createdAt)}
        </p>

        {hasChanges && (
          <button
            onClick={() => setShowChanges((v) => !v)}
            className="mt-1.5 flex items-center gap-1 text-caption text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground)] transition-colors duration-75"
          >
            {showChanges ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
            {showChanges ? "Hide" : "Show"} changes
          </button>
        )}

        {showChanges && hasChanges && (
          <div className="mt-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3">
            <dl className="space-y-1.5">
              {Object.entries(entry.changes!).map(([field, change]) => (
                <div key={field} className="grid grid-cols-[auto_1fr] gap-x-3">
                  <dt className="text-caption font-medium text-[var(--color-foreground-muted)] capitalize">
                    {field.replace(/_/g, " ")}
                  </dt>
                  <dd className="text-caption text-[var(--color-foreground)] font-mono truncate">
                    {change.old != null ? (
                      <>
                        <span className="text-[var(--color-danger-foreground)] line-through">
                          {String(change.old)}
                        </span>
                        {" → "}
                      </>
                    ) : null}
                    <span className="text-[var(--color-success-foreground)]">
                      {String(change.new ?? "—")}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Panel ────────────────────────────────────────────────────────────────────
interface AuditLogPanelProps {
  entityType: string;
  entityId: string;
  /** Show an "Open" link on each entry — useful on the global audit log list page */
  showEntityLinks?: boolean;
}

export function AuditLogPanel({ entityType, entityId, showEntityLinks = false }: AuditLogPanelProps) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useAuditLogs({
    entityType,
    entityId,
    page,
    limit: 20,
  });

  if (isLoading) {
    return (
      <div className="space-y-4 py-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="h-7 w-7 rounded-full shrink-0" />
            <div className="flex-1 space-y-1.5 pt-0.5">
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <p className="text-small text-[var(--color-foreground-muted)]">
          Could not load audit history.
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const entries = data?.data ?? [];
  const meta = data?.meta;

  if (entries.length === 0) {
    return (
      <p className="py-8 text-center text-small text-[var(--color-foreground-subtle)]">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <div>
      <div className="space-y-0">
        {entries.map((entry) => (
          <AuditEntry key={entry.id} entry={entry} showEntityLink={showEntityLinks} />
        ))}
      </div>

      {meta && meta.totalPages > 1 && (
        <div className="flex justify-center gap-2 pt-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="flex items-center text-caption text-[var(--color-foreground-muted)]">
            Page {page} of {meta.totalPages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={page >= meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
