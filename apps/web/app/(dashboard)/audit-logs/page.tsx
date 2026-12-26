"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsString, useQueryState } from "nuqs";
import { ExternalLink, ShieldCheck } from "lucide-react";

const ENTITY_ROUTES: Record<string, string> = {
  Invoice: "invoices", Quotation: "quotations",
  PurchaseOrder: "purchase-orders", purchase_order: "purchase-orders",
  Customer: "customers", Supplier: "suppliers", Inquiry: "inquiries",
  BatchRecord: "batches", RawMaterial: "raw-materials",
  Payment: "payments", Formulation: "formulations",
  Equipment: "equipment", Document: "documents",
  PackagingApproval: "packaging", Product: "products",
};

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useTableParams } from "@/lib/nuqs";
import { useAuditLogs } from "@/lib/queries/audit-logs";
import { useMe } from "@/lib/queries/auth";
import { formatDateTime, formatRelative } from "@/lib/format";
import type { AuditLogEntry } from "@/types/audit-log";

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

const ENTITY_TYPES = [
  "Invoice", "PurchaseOrder", "Quotation", "Customer", "Supplier",
  "RawMaterial", "Formulation", "BatchRecord", "PackagingApproval",
  "Document", "Payment", "Equipment", "Product", "User",
];

const ACTIONS = ["CREATE", "UPDATE", "DELETE", "STATUS_CHANGE"];

function buildColumns(): ColumnDef<AuditLogEntry>[] {
  return [
    {
      id: "when",
      header: "When",
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <p className="text-small text-[var(--color-foreground)]">{formatRelative(row.original.createdAt)}</p>
          <p className="text-caption text-[var(--color-foreground-subtle)]">{formatDateTime(row.original.createdAt)}</p>
        </div>
      ),
    },
    {
      id: "user",
      header: "User",
      enableSorting: false,
      cell: ({ row }) => {
        const u = row.original.user;
        if (!u) return <span className="text-caption text-[var(--color-foreground-subtle)]">System</span>;
        const name = [u.firstName, u.lastName].filter(Boolean).join(" ");
        return (
          <div>
            <p className="text-small font-medium">{name || u.email}</p>
            {name && <p className="text-caption text-[var(--color-foreground-subtle)]">{u.email}</p>}
          </div>
        );
      },
    },
    {
      accessorKey: "action",
      header: "Action",
      enableSorting: false,
      cell: ({ row }) => <ActionBadge action={row.original.action} />,
    },
    {
      id: "entity",
      header: "Entity",
      enableSorting: false,
      cell: ({ row }) => {
        const route = ENTITY_ROUTES[row.original.entityType];
        return (
          <div>
            <p className="text-small font-medium">{row.original.entityType}</p>
            {route ? (
              <Link
                href={`/${route}/${row.original.entityId}`}
                className="inline-flex items-center gap-1 text-caption font-mono text-[var(--color-primary)] hover:underline truncate max-w-[120px]"
                onClick={(e) => e.stopPropagation()}
              >
                {row.original.entityId.slice(0, 8)}… <ExternalLink size={9} aria-hidden="true" />
              </Link>
            ) : (
              <p className="text-caption font-mono text-[var(--color-foreground-subtle)] truncate max-w-[120px]">
                {row.original.entityId}
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: "changes",
      header: "Changes",
      enableSorting: false,
      cell: ({ row }) => {
        const changes = row.original.changes;
        const count = changes ? Object.keys(changes).length : 0;
        if (!count) return <span className="text-caption text-[var(--color-foreground-subtle)]">—</span>;
        return (
          <span className="text-caption text-[var(--color-foreground-muted)]">
            {count} field{count > 1 ? "s" : ""}
          </span>
        );
      },
    },
  ];
}

export default function AuditLogsPage() {
  const router = useRouter();
  const { data: me, isLoading: meLoading } = useMe();
  const isAdmin = me?.role === "ADMIN";

  const [{ page, limit }] = useTableParams();
  const [entityFilter, setEntityFilter] = useQueryState("entity", parseAsString.withDefault("all"));
  const [actionFilter, setActionFilter] = useQueryState("action", parseAsString.withDefault("all"));
  const [startDate, setStartDate] = useQueryState("from", parseAsString.withDefault(""));
  const [endDate, setEndDate] = useQueryState("to", parseAsString.withDefault(""));

  const { data, isLoading, isError, refetch } = useAuditLogs({
    page, limit,
    entityType: entityFilter === "all" ? undefined : entityFilter,
    action: actionFilter === "all" ? undefined : actionFilter,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const columns = useMemo(() => buildColumns(), []);
  const logs = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  // Guard: redirect non-admins once auth state is known
  useEffect(() => {
    if (!meLoading && !isAdmin) router.push("/dashboard");
  }, [meLoading, isAdmin, router]);

  if (!meLoading && !isAdmin) return null;

  const toolbarActions = (
    <div className="flex items-center gap-2 flex-wrap">
      <Select value={entityFilter} onValueChange={setEntityFilter}>
        <SelectTrigger className="h-8 w-[160px] text-small">
          <SelectValue placeholder="All entities" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All entities</SelectItem>
          {ENTITY_TYPES.map((e) => (
            <SelectItem key={e} value={e} className="text-small">{e}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={actionFilter} onValueChange={setActionFilter}>
        <SelectTrigger className="h-8 w-[140px] text-small">
          <SelectValue placeholder="All actions" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all" className="text-small">All actions</SelectItem>
          {ACTIONS.map((a) => (
            <SelectItem key={a} value={a} className="text-small">{ACTION_CONFIG[a]?.label ?? a}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex items-center gap-1.5">
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-8 w-[135px] text-small"
          aria-label="From date"
        />
        <span className="text-caption text-[var(--color-foreground-subtle)]">–</span>
        <Input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-8 w-[135px] text-small"
          aria-label="To date"
        />
      </div>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Audit Logs" />
      <ErrorState description="Could not load audit logs." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Complete history of all mutations in the system. ADMIN access only."
      />
      <DataTable
        columns={columns}
        data={logs}
        total={total}
        isLoading={isLoading}
        searchPlaceholder="Search…"
        actions={toolbarActions}
        onRowClick={(row) => router.push(`/audit-logs/${row.id}`)}
        emptyState={
          !isLoading && logs.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No audit events match your filters"
              description="Try adjusting the entity, action, or date range filters."
            />
          ) : undefined
        }
      />
    </div>
  );
}
