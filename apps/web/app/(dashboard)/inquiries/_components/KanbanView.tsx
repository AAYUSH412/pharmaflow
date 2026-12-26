"use client";

import { useRouter } from "next/navigation";
import { MessageSquare, Package } from "lucide-react";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Inquiry, InquiryStatus } from "@/types/inquiry";
import { STATUS_CONFIG } from "./InquiryStatusBadge";

// Ordered columns — terminal ones at end
const KANBAN_COLUMNS: InquiryStatus[] = [
  "NEW", "CONTACTED", "QUOTATION_SENT", "NEGOTIATING",
  "CONFIRMED", "CLOSED_WON", "CLOSED_LOST",
];

const COLUMN_WIDTH = 280;

function KanbanCard({ inquiry }: { inquiry: Inquiry }) {
  const router = useRouter();
  const cfg = STATUS_CONFIG[inquiry.status];

  return (
    <button
      type="button"
      onClick={() => router.push(`/inquiries/${inquiry.id}`)}
      className="group w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-left shadow-[var(--shadow-xs)] transition-all hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-sm)]"
    >
      {/* Inquiry number */}
      <p className="font-mono text-caption font-medium text-[var(--color-foreground-subtle)]">
        {inquiry.inquiryNumber}
      </p>

      {/* Subject */}
      <p className="mt-1 text-small font-medium text-[var(--color-foreground)] line-clamp-2">
        {inquiry.subject}
      </p>

      {/* Customer */}
      <p className="mt-1 text-caption text-[var(--color-foreground-muted)]">
        {inquiry.customer.name}
        {inquiry.customer.contactPerson && ` · ${inquiry.customer.contactPerson}`}
      </p>

      {/* Footer: counts + date */}
      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-3 text-caption text-[var(--color-foreground-subtle)]">
          {(inquiry._count?.items ?? 0) > 0 && (
            <span className="flex items-center gap-1">
              <Package size={11} aria-hidden="true" />
              {inquiry._count!.items}
            </span>
          )}
          {(inquiry._count?.followUps ?? 0) > 0 && (
            <span className="flex items-center gap-1">
              <MessageSquare size={11} aria-hidden="true" />
              {inquiry._count!.followUps}
            </span>
          )}
        </div>
        <span className="text-caption text-[var(--color-foreground-subtle)]">
          {formatRelative(inquiry.updatedAt)}
        </span>
      </div>

      {/* Status accent bar */}
      <div className={cn("mt-3 h-0.5 w-full rounded-full opacity-60", cfg.dot)} aria-hidden="true" />
    </button>
  );
}

function KanbanColumn({ status, inquiries }: { status: InquiryStatus; inquiries: Inquiry[] }) {
  const cfg = STATUS_CONFIG[status];
  const isTerminal = status === "CLOSED_WON" || status === "CLOSED_LOST";

  return (
    <div
      className="flex shrink-0 flex-col gap-2"
      style={{ width: COLUMN_WIDTH }}
      aria-label={`${cfg.label} column`}
    >
      {/* Column header */}
      <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className={cn("h-2 w-2 rounded-full", cfg.dot)} aria-hidden="true" />
          <span className="text-small font-semibold text-[var(--color-foreground)]">
            {cfg.label}
          </span>
        </div>
        <span className={cn(
          "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-micro font-semibold",
          inquiries.length > 0 ? cfg.badge : "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
        )}>
          {inquiries.length}
        </span>
      </div>

      {/* Cards */}
      <div className={cn("flex flex-col gap-2", isTerminal && "opacity-75")}>
        {inquiries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--color-border)] py-8 text-center">
            <p className="text-caption text-[var(--color-foreground-subtle)]">Empty</p>
          </div>
        ) : (
          inquiries.map((inq) => <KanbanCard key={inq.id} inquiry={inq} />)
        )}
      </div>
    </div>
  );
}

interface KanbanViewProps {
  inquiries: Inquiry[];
  isLoading: boolean;
}

export function KanbanView({ inquiries, isLoading }: KanbanViewProps) {
  // Group by status
  const byStatus = KANBAN_COLUMNS.reduce<Record<string, Inquiry[]>>((acc, status) => {
    acc[status] = inquiries.filter((i) => i.status === status);
    return acc;
  }, {});

  if (isLoading) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-4">
        {KANBAN_COLUMNS.map((s) => (
          <div key={s} className="shrink-0 space-y-2" style={{ width: COLUMN_WIDTH }}>
            <div className="h-9 animate-pulse rounded-lg bg-[var(--color-surface-muted)]" />
            {[1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-[var(--color-surface-muted)]" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-4" style={{ minWidth: KANBAN_COLUMNS.length * (COLUMN_WIDTH + 16) }}>
        {KANBAN_COLUMNS.map((status) => (
          <KanbanColumn key={status} status={status} inquiries={byStatus[status] ?? []} />
        ))}
      </div>
    </div>
  );
}
