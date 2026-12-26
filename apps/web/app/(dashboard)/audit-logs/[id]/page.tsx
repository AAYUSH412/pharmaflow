"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuditLog } from "@/lib/queries/audit-logs";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

const ACTION_CONFIG: Record<string, { label: string; badge: string }> = {
  CREATE:        { label: "Create",        badge: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]" },
  UPDATE:        { label: "Update",        badge: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]" },
  DELETE:        { label: "Delete",        badge: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]"  },
  STATUS_CHANGE: { label: "Status Change", badge: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]"     },
};

function ActionBadge({ action }: { action: string }) {
  const cfg = ACTION_CONFIG[action.toUpperCase()] ?? { label: action, badge: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]" };
  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-micro font-medium ${cfg.badge}`}>
      {cfg.label}
    </span>
  );
}

function JsonDiffViewer({ changes }: { changes: Record<string, { old: unknown; new: unknown }> }) {
  const fields = Object.entries(changes);
  if (!fields.length) return <p className="text-small text-[var(--color-foreground-subtle)] py-4">No field changes recorded.</p>;

  function formatValue(v: unknown): string {
    if (v == null) return "—";
    if (typeof v === "object") return JSON.stringify(v, null, 2);
    return String(v);
  }

  return (
    <div className="space-y-3">
      {fields.map(([field, change]) => (
        <div key={field} className="rounded-lg border border-[var(--color-border)] overflow-hidden">
          <div className="px-4 py-2 bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
            <span className="text-caption font-medium text-[var(--color-foreground-muted)] uppercase tracking-wide">
              {field.replace(/_/g, " ")}
            </span>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[var(--color-border)] md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="px-4 py-3">
              <p className="text-caption font-medium text-[var(--color-danger-foreground)] mb-1.5">Before</p>
              <pre className={cn(
                "text-caption font-mono whitespace-pre-wrap break-words",
                "text-[var(--color-foreground-muted)]",
                change.old != null ? "line-through opacity-70" : "",
              )}>
                {formatValue(change.old)}
              </pre>
            </div>
            <div className="px-4 py-3">
              <p className="text-caption font-medium text-[var(--color-success-foreground)] mb-1.5">After</p>
              <pre className="text-caption font-mono whitespace-pre-wrap break-words text-[var(--color-foreground)]">
                {formatValue(change.new)}
              </pre>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AuditLogDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: entry, isLoading, isError, refetch } = useAuditLog(id);

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !entry) return (
    <ErrorState
      description="Could not load audit log entry."
      retry={refetch}
      action={{ label: "Back to audit logs", onClick: () => router.push("/audit-logs") }}
    />
  );

  const userName = entry.user
    ? [entry.user.firstName, entry.user.lastName].filter(Boolean).join(" ") || entry.user.email
    : "System";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log Entry"
        description={`${entry.action} on ${entry.entityType}`}
        breadcrumb={[
          { label: "Audit Logs", href: "/audit-logs" },
          { label: entry.id.split("-")[0] + "…" },
        ]}
        actions={<ActionBadge action={entry.action} />}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Event details */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center gap-2">
            <ShieldCheck size={15} className="text-[var(--color-foreground-muted)]" aria-hidden="true" />
            <h2 className="text-h3">Event Details</h2>
          </div>
          <div className="px-5 py-4 space-y-3">
            {[
              ["Action", <ActionBadge key="a" action={entry.action} />],
              ["Entity Type", <span key="et" className="font-medium">{entry.entityType}</span>],
              ["Entity ID", <span key="ei" className="font-mono text-caption">{entry.entityId}</span>],
              ["Performed By", userName],
              ["Email", entry.user?.email ?? "—"],
              ["Timestamp", formatDateTime(entry.createdAt)],
              ["Relative", formatRelative(entry.createdAt)],
            ].map(([label, value]) => (
              <div key={label as string} className="flex justify-between text-small gap-4">
                <span className="text-[var(--color-foreground-muted)] shrink-0">{label}</span>
                <span className="text-right">{value as React.ReactNode}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Technical info */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--color-border)]">
            <h2 className="text-h3">Technical Info</h2>
          </div>
          <div className="px-5 py-4 space-y-3">
            {[
              ["Log ID", <span key="lid" className="font-mono text-caption">{entry.id}</span>],
              ["IP Address", entry.ipAddress ?? "—"],
              ["User Agent", entry.userAgent
                ? <span key="ua" className="text-caption text-[var(--color-foreground-muted)] break-all">{entry.userAgent}</span>
                : "—"
              ],
            ].map(([label, value]) => (
              <div key={label as string} className="flex justify-between text-small gap-4">
                <span className="text-[var(--color-foreground-muted)] shrink-0">{label}</span>
                <span className="text-right max-w-[260px]">{value as React.ReactNode}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Field changes diff */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--color-border)]">
          <h2 className="text-h3">
            Field Changes
            {entry.changes && Object.keys(entry.changes).length > 0 && (
              <span className="ml-2 rounded-full bg-[var(--color-surface-muted)] px-2 py-0 text-caption font-medium">
                {Object.keys(entry.changes).length}
              </span>
            )}
          </h2>
        </div>
        <div className="px-5 py-4">
          {entry.changes && Object.keys(entry.changes).length > 0
            ? <JsonDiffViewer changes={entry.changes} />
            : <p className="text-small text-[var(--color-foreground-subtle)] py-2">No field changes recorded for this event.</p>
          }
        </div>
      </div>
    </div>
  );
}
