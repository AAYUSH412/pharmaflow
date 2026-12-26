"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import {
  Building2, Clock, CreditCard, Globe, Mail, MapPin,
  MoreHorizontal, Pencil, Phone, Star, Trash2,
} from "lucide-react";
import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate, formatINR } from "@/lib/format";
import {
  useDeleteSupplier, useSupplier, useSupplierDocuments,
  useSupplierPurchaseOrders, useSupplierRateHistory,
} from "@/lib/queries/suppliers";
import { cn } from "@/lib/utils";
import type { Supplier } from "@/types/supplier";
import { useTrackRecentlyViewed } from "@/hooks/useRecentlyViewed";
import type { PurchaseOrder } from "@/types/purchase-order";
import type { DocumentRecord } from "@/types/document";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DocumentTypeBadge } from "../../documents/_components/DocumentTypeBadge";

// ─── Detail field ─────────────────────────────────────────────────────────────
function DetailField({
  label,
  value,
  mono,
  icon: Icon,
}: {
  label: string;
  value?: string | number | null;
  mono?: boolean;
  icon?: React.ElementType;
}) {
  if (value == null || value === "") return null;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-caption text-[var(--color-foreground-subtle)] uppercase tracking-wide">
        {label}
      </dt>
      <dd
        className={cn(
          "text-small text-[var(--color-foreground)] flex items-center gap-1.5",
          mono && "font-mono",
        )}
      >
        {Icon && <Icon size={13} className="text-[var(--color-foreground-subtle)] shrink-0" aria-hidden="true" />}
        {value}
      </dd>
    </div>
  );
}

// ─── Active badge ─────────────────────────────────────────────────────────────
function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
        isActive
          ? "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]"
          : "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full",
          isActive ? "bg-[var(--color-success)]" : "bg-[var(--color-neutral)]")}
        aria-hidden="true"
      />
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

// ─── Info tab ─────────────────────────────────────────────────────────────────
function InfoTab({ supplier }: { supplier: Supplier }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* Contact */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Contact</h3>
        <dl className="grid grid-cols-1 gap-3">
          <DetailField label="Contact person" value={supplier.contactPerson} />
          <DetailField label="Email" value={supplier.email} icon={Mail} />
          <DetailField label="Phone" value={supplier.phone} icon={Phone} />
        </dl>
      </div>

      {/* Address */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Address</h3>
        <dl className="grid grid-cols-1 gap-3">
          <DetailField label="Street" value={supplier.address} icon={MapPin} />
          <DetailField label="City" value={supplier.city} />
          <DetailField label="State" value={supplier.state} icon={Globe} />
          <DetailField label="Pincode" value={supplier.pincode} />
        </dl>
      </div>

      {/* Tax */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Tax & Registration</h3>
        <dl className="grid grid-cols-1 gap-3">
          <DetailField label="GSTIN" value={supplier.gstin} mono />
          <DetailField label="PAN" value={supplier.pan} mono />
        </dl>
      </div>

      {/* Business */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Business Terms</h3>
        <dl className="grid grid-cols-1 gap-3">
          <DetailField
            label="Payment terms"
            value={supplier.paymentTerms != null ? `${supplier.paymentTerms} days` : null}
            icon={Clock}
          />
          <DetailField
            label="Credit limit"
            value={supplier.creditLimit != null
              ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(supplier.creditLimit)
              : null}
            icon={CreditCard}
          />
          <DetailField
            label="Rating"
            value={supplier.rating != null ? `${supplier.rating} / 5` : null}
            icon={Star}
          />
        </dl>
      </div>

      {/* Notes */}
      {supplier.notes && (
        <div className="md:col-span-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-2">
          <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Notes</h3>
          <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-wrap">{supplier.notes}</p>
        </div>
      )}

      {/* Meta */}
      <div className="md:col-span-2 flex items-center gap-4 text-caption text-[var(--color-foreground-subtle)]">
        <span>Created {formatDate(supplier.createdAt)}</span>
        <span>·</span>
        <span>Updated {formatDate(supplier.updatedAt)}</span>
      </div>
    </div>
  );
}

// ─── PO tab ───────────────────────────────────────────────────────────────────
function PurchaseOrdersTab({ supplierId }: { supplierId: string }) {
  const router = useRouter();
  const { data, isLoading } = useSupplierPurchaseOrders(supplierId);
  const items = (data as { data?: PurchaseOrder[] } | undefined)?.data ?? [];

  if (isLoading) return (
    <div className="py-8 text-center text-small text-[var(--color-foreground-muted)]">Loading purchase orders…</div>
  );
  if (!items.length) return (
    <EmptyState icon={Building2} title="No purchase orders yet"
      description="Purchase orders for this supplier will appear here once created." />
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full text-small">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">PO #</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Status</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">PO Date</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Expected</th>
            <th className="px-4 py-3 text-right font-medium text-[var(--color-foreground-subtle)]">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {items.map((po) => (
            <tr key={po.id} className="hover:bg-[var(--color-surface-muted)] cursor-pointer" onClick={() => router.push(`/purchase-orders/${po.id}`)}>
              <td className="px-4 py-3 font-mono text-[var(--color-foreground)]">{po.poNumber}</td>
              <td className="px-4 py-3"><StatusBadge status={po.status} entity="po" /></td>
              <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{formatDate(po.orderDate ?? po.createdAt)}</td>
              <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{po.expectedDate ? formatDate(po.expectedDate) : "—"}</td>
              <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--color-foreground)]">{formatINR(po.totalValue ?? po.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Documents tab ────────────────────────────────────────────────────────────
function DocumentsTab({ supplierId }: { supplierId: string }) {
  const router = useRouter();
  const { data, isLoading } = useSupplierDocuments(supplierId);
  const items = (data as { data?: DocumentRecord[] } | undefined)?.data ?? [];

  if (isLoading) return (
    <div className="py-8 text-center text-small text-[var(--color-foreground-muted)]">Loading documents…</div>
  );
  if (!items.length) return (
    <EmptyState icon={Building2} title="No documents yet"
      description="COAs, test reports, and other documents linked to this supplier will appear here." />
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full text-small">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Name</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Type</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Uploaded</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Expires</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {items.map((doc) => (
            <tr key={doc.id} className="hover:bg-[var(--color-surface-muted)] cursor-pointer" onClick={() => router.push(`/documents/${doc.id}`)}>
              <td className="px-4 py-3 font-medium text-[var(--color-foreground)]">{doc.name}</td>
              <td className="px-4 py-3"><DocumentTypeBadge type={doc.type} /></td>
              <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{formatDate(doc.createdAt)}</td>
              <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{doc.expiresAt ? formatDate(doc.expiresAt) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Rate history tab ─────────────────────────────────────────────────────────
type RateCard = {
  id: string;
  rawMaterial?: { name: string } | null;
  materialName?: string | null;
  unitPrice: number;
  quantity?: number | null;
  unit?: string | null;
  date?: string | null;
  createdAt: string;
  purchaseOrder?: { poNumber: string } | null;
};

function RateHistoryTab({ supplierId }: { supplierId: string }) {
  const { data, isLoading } = useSupplierRateHistory(supplierId);
  const items = (data as { data?: RateCard[] } | undefined)?.data ?? [];

  if (isLoading) return (
    <div className="py-8 text-center text-small text-[var(--color-foreground-muted)]">Loading rate history…</div>
  );
  if (!items.length) return (
    <EmptyState icon={Building2} title="No rate history"
      description="Material price history from this supplier's purchase orders will appear here." />
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full text-small">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Material</th>
            <th className="px-4 py-3 text-right font-medium text-[var(--color-foreground-subtle)]">Unit Price</th>
            <th className="px-4 py-3 text-center font-medium text-[var(--color-foreground-subtle)]">Qty / Unit</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Date</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Source PO</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {items.map((rc) => (
            <tr key={rc.id} className="hover:bg-[var(--color-surface-muted)]">
              <td className="px-4 py-3 font-medium text-[var(--color-foreground)]">
                {rc.rawMaterial?.name ?? rc.materialName ?? "—"}
              </td>
              <td className="px-4 py-3 text-right font-mono text-[var(--color-foreground)]">
                {formatINR(rc.unitPrice)}
              </td>
              <td className="px-4 py-3 text-center text-[var(--color-foreground-muted)]">
                {rc.quantity ? `${rc.quantity} ${rc.unit ?? ""}`.trim() : "—"}
              </td>
              <td className="px-4 py-3 text-[var(--color-foreground-muted)]">
                {formatDate(rc.date ?? rc.createdAt)}
              </td>
              <td className="px-4 py-3 font-mono text-[var(--color-foreground-muted)]">
                {rc.purchaseOrder?.poNumber ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function SupplierDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteSupplier();
  const { data: supplier, isLoading, isError, refetch } = useSupplier(id);
  useTrackRecentlyViewed(supplier ? { id, label: supplier.name, href: `/suppliers/${id}`, entityType: "Supplier" } : null);

  async function handleDelete() {
    if (!supplier) return;
    const ok = await confirm({
      title: "Deactivate Supplier",
      message: `"${supplier.name}" will be deactivated. Existing purchase orders and history are preserved.`,
      confirmLabel: "Deactivate",
      variant: "destructive",
    });
    if (ok) {
      deleteMutation.mutate(id, {
        onSuccess: () => router.push("/suppliers"),
      });
    }
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !supplier) {
    return (
      <ErrorState
        description="Could not load supplier details."
        retry={refetch}
        action={{ label: "Back to suppliers", onClick: () => router.push("/suppliers") }}
      />
    );
  }

  const actions = (
    <div className="flex items-center gap-2">
      <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]}>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/suppliers/${id}/edit`)}
        >
          <Pencil size={14} aria-hidden="true" />
          Edit
        </Button>
      </RoleGate>

      <RoleGate roles={["ADMIN"]}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" aria-label="More actions">
              <MoreHorizontal size={14} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]"
              onClick={handleDelete}
            >
              <Trash2 size={13} aria-hidden="true" />
              Deactivate
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </RoleGate>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={supplier.name}
        breadcrumb={[
          { label: "Suppliers", href: "/suppliers" },
          { label: supplier.name },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <ActiveBadge isActive={supplier.isActive} />
            {actions}
          </div>
        }
      />

      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Info</TabsTrigger>
          <TabsTrigger value="purchase-orders">Purchase Orders</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="rate-history">Rate History</TabsTrigger>
          <TabsTrigger value="audit-log">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="mt-6">
          <InfoTab supplier={supplier} />
        </TabsContent>

        <TabsContent value="purchase-orders" className="mt-6">
          <PurchaseOrdersTab supplierId={id} />
        </TabsContent>

        <TabsContent value="documents" className="mt-6">
          <DocumentsTab supplierId={id} />
        </TabsContent>

        <TabsContent value="rate-history" className="mt-6">
          <RateHistoryTab supplierId={id} />
        </TabsContent>

        <TabsContent value="audit-log" className="mt-6">
          <AuditLogPanel entityType="Supplier" entityId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
