"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, Building2, Clock, CreditCard, FileText,
  Globe, Mail, MoreHorizontal, Pencil, Phone, Star, Trash2,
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
  useCustomer, useCustomerInquiries, useCustomerInvoices,
  useCustomerOutstanding, useDeleteCustomer,
} from "@/lib/queries/customers";
import { cn } from "@/lib/utils";
import type { Customer, CustomerType, OutstandingData } from "@/types/customer";
import { useTrackRecentlyViewed } from "@/hooks/useRecentlyViewed";
import type { Inquiry } from "@/types/inquiry";
import type { Invoice } from "@/types/invoice";
import { StatusBadge } from "@/components/shared/StatusBadge";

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

const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  REGULAR: "Regular",
  DISTRIBUTOR: "Distributor",
  RETAILER: "Retailer",
  EXPORT: "Export",
};

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

// ─── Info tab ─────────────────────────────────────────────────────────────────
function InfoTab({ customer }: { customer: Customer }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* Contact */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Contact</h3>
        <dl className="grid grid-cols-1 gap-3">
          <DetailField label="Contact person" value={customer.contactPerson} />
          <DetailField label="Email" value={customer.email} icon={Mail} />
          <DetailField label="Phone" value={customer.phone} icon={Phone} />
          {customer.customerType && (
            <DetailField label="Customer type" value={CUSTOMER_TYPE_LABELS[customer.customerType]} />
          )}
        </dl>
      </div>

      {/* Billing address */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Billing Address</h3>
        <dl className="grid grid-cols-1 gap-3">
          <DetailField label="Street" value={customer.address} icon={Building2} />
          <DetailField label="City" value={customer.city} />
          <DetailField label="State" value={customer.state} icon={Globe} />
          <DetailField label="Pincode" value={customer.pincode} />
        </dl>
      </div>

      {/* Shipping address (only if set) */}
      {(customer.shippingAddress || customer.shippingCity) && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Shipping Address</h3>
          <dl className="grid grid-cols-1 gap-3">
            <DetailField label="Street" value={customer.shippingAddress} />
            <DetailField label="City" value={customer.shippingCity} />
            <DetailField label="State" value={customer.shippingState} />
            <DetailField label="Pincode" value={customer.shippingPincode} />
          </dl>
        </div>
      )}

      {/* Tax & Compliance */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Tax & Compliance</h3>
        <dl className="grid grid-cols-1 gap-3">
          <DetailField label="GSTIN" value={customer.gstin} mono />
          <DetailField label="Drug license no." value={customer.drugLicenseNo} mono />
        </dl>
      </div>

      {/* Business Terms */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Business Terms</h3>
        <dl className="grid grid-cols-1 gap-3">
          <DetailField
            label="Payment terms"
            value={customer.paymentTerms != null ? `${customer.paymentTerms} days` : null}
            icon={Clock}
          />
          <DetailField
            label="Credit limit"
            value={customer.creditLimit != null ? INR.format(customer.creditLimit) : null}
            icon={CreditCard}
          />
          <DetailField
            label="Rating"
            value={customer.rating != null ? `${customer.rating} / 5` : null}
            icon={Star}
          />
        </dl>
      </div>

      {/* Notes */}
      {customer.notes && (
        <div className="md:col-span-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-2">
          <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Notes</h3>
          <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-wrap">{customer.notes}</p>
        </div>
      )}

      {/* Meta */}
      <div className="md:col-span-2 flex items-center gap-4 text-caption text-[var(--color-foreground-subtle)]">
        <span>Created {formatDate(customer.createdAt)}</span>
        <span>·</span>
        <span>Updated {formatDate(customer.updatedAt)}</span>
      </div>
    </div>
  );
}

// ─── Outstanding tab ──────────────────────────────────────────────────────────
function OutstandingTab({ customerId, creditLimit }: { customerId: string; creditLimit: number | null }) {
  const { data, isLoading } = useCustomerOutstanding(customerId);

  if (isLoading) {
    return (
      <div className="py-8 text-center text-small text-[var(--color-foreground-muted)]">
        Loading outstanding balance…
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        icon={CreditCard}
        title="No outstanding balance"
        description="This customer has no unpaid invoices."
      />
    );
  }

  const outstanding = data as OutstandingData;
  const total = outstanding.totalOutstanding ?? 0;
  const isOverLimit = creditLimit != null && total > creditLimit;
  const creditUtilPct = creditLimit && creditLimit > 0 ? Math.min((total / creditLimit) * 100, 100) : null;

  // Compute aging buckets from invoices if backend doesn't send them
  const invoices = outstanding.invoices ?? [];
  const buckets = outstanding.buckets ?? {
    current: invoices.filter(i => i.daysOverdue <= 0 || i.daysOverdue <= 30).reduce((s, i) => s + i.balanceAmount, 0),
    days31_60: invoices.filter(i => i.daysOverdue > 30 && i.daysOverdue <= 60).reduce((s, i) => s + i.balanceAmount, 0),
    days61_90: invoices.filter(i => i.daysOverdue > 60 && i.daysOverdue <= 90).reduce((s, i) => s + i.balanceAmount, 0),
    days90Plus: invoices.filter(i => i.daysOverdue > 90).reduce((s, i) => s + i.balanceAmount, 0),
  };

  return (
    <div className="space-y-6">
      {/* Credit limit warning */}
      {isOverLimit && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-tint)] p-4">
          <AlertTriangle size={16} className="mt-0.5 text-[var(--color-danger)] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-small font-semibold text-[var(--color-danger-foreground)]">
              Credit limit exceeded
            </p>
            <p className="text-caption text-[var(--color-danger-foreground)]">
              Outstanding {INR.format(total)} exceeds credit limit of {INR.format(creditLimit!)}.
              Review outstanding invoices before processing new orders.
            </p>
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total outstanding */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-caption text-[var(--color-foreground-subtle)] uppercase tracking-wide">
            Total outstanding
          </p>
          <p className={cn(
            "mt-1 font-mono text-h1 font-semibold",
            isOverLimit ? "text-[var(--color-danger)]" : "text-[var(--color-foreground)]",
          )}>
            {INR.format(total)}
          </p>
          {creditLimit != null && creditUtilPct != null && (
            <div className="mt-3 space-y-1">
              <div className="flex items-center justify-between text-caption text-[var(--color-foreground-subtle)]">
                <span>Credit limit</span>
                <span className="font-medium">{creditUtilPct.toFixed(0)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--color-surface-muted)]">
                <div
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    creditUtilPct >= 100
                      ? "bg-[var(--color-danger)]"
                      : creditUtilPct >= 80
                      ? "bg-[var(--color-warning)]"
                      : "bg-[var(--color-success)]",
                  )}
                  style={{ width: `${creditUtilPct}%` }}
                />
              </div>
              <p className="text-caption text-[var(--color-foreground-subtle)]">
                Limit: {INR.format(creditLimit)}
              </p>
            </div>
          )}
        </div>

        {/* Aging buckets */}
        {[
          { label: "0–30 days", value: buckets.current, color: "text-[var(--color-foreground)]" },
          { label: "31–60 days", value: buckets.days31_60, color: "text-[var(--color-warning-foreground)]" },
          { label: "61–90 days", value: buckets.days61_90, color: "text-[var(--color-danger-foreground)]" },
          { label: "90+ days", value: buckets.days90Plus, color: "text-[var(--color-danger)]" },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <p className="text-caption text-[var(--color-foreground-subtle)] uppercase tracking-wide">
              {label}
            </p>
            <p className={cn("mt-1 font-mono text-h1 font-semibold", color)}>
              {INR.format(value)}
            </p>
          </div>
        ))}
      </div>

      {/* Invoice breakdown */}
      {invoices.length > 0 && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="border-b border-[var(--color-border)] px-5 py-3">
            <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">
              Outstanding Invoices
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-[var(--color-surface-muted)]">
                  {["Invoice #", "Due Date", "Days Overdue", "Invoice Amount", "Balance Due"].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-2 text-left text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-muted)] transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-small font-medium text-[var(--color-foreground)]">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)]">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "text-small font-medium",
                        inv.daysOverdue > 90
                          ? "text-[var(--color-danger)]"
                          : inv.daysOverdue > 60
                          ? "text-[var(--color-danger-foreground)]"
                          : inv.daysOverdue > 30
                          ? "text-[var(--color-warning-foreground)]"
                          : "text-[var(--color-foreground-muted)]",
                      )}>
                        {inv.daysOverdue <= 0 ? "Current" : `${inv.daysOverdue}d`}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-small text-[var(--color-foreground-muted)]">
                      {INR.format(inv.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-small font-semibold text-[var(--color-foreground)]">
                      {INR.format(inv.balanceAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Inquiries tab ────────────────────────────────────────────────────────────
function InquiriesTab({ customerId }: { customerId: string }) {
  const router = useRouter();
  const { data, isLoading } = useCustomerInquiries(customerId);
  const items = ((data as { data?: Inquiry[] } | undefined)?.data ?? []);

  if (isLoading) return (
    <div className="py-8 text-center text-small text-[var(--color-foreground-muted)]">Loading inquiries…</div>
  );
  if (!items.length) return (
    <EmptyState icon={FileText} title="No inquiries yet"
      description="Inquiries from this customer will appear here once created." />
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full text-small">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Inquiry #</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Subject</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Status</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Date</th>
            <th className="px-4 py-3 text-center font-medium text-[var(--color-foreground-subtle)]">Items</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {items.map((inq) => (
            <tr key={inq.id} className="hover:bg-[var(--color-surface-muted)] cursor-pointer" onClick={() => router.push(`/inquiries/${inq.id}`)}>
              <td className="px-4 py-3 font-mono text-[var(--color-foreground)]">{inq.inquiryNumber}</td>
              <td className="px-4 py-3 text-[var(--color-foreground)]">{inq.subject}</td>
              <td className="px-4 py-3"><StatusBadge status={inq.status} entity="inquiry" /></td>
              <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{formatDate(inq.createdAt)}</td>
              <td className="px-4 py-3 text-center text-[var(--color-foreground-muted)]">{inq.items?.length ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Invoices tab ─────────────────────────────────────────────────────────────
function InvoicesTab({ customerId }: { customerId: string }) {
  const router = useRouter();
  const { data, isLoading } = useCustomerInvoices(customerId);
  const items = ((data as { data?: Invoice[] } | undefined)?.data ?? []);

  if (isLoading) return (
    <div className="py-8 text-center text-small text-[var(--color-foreground-muted)]">Loading invoices…</div>
  );
  if (!items.length) return (
    <EmptyState icon={FileText} title="No invoices yet"
      description="Invoices raised for this customer will appear here." />
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full text-small">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Invoice #</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Status</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Invoice Date</th>
            <th className="px-4 py-3 text-left font-medium text-[var(--color-foreground-subtle)]">Due Date</th>
            <th className="px-4 py-3 text-right font-medium text-[var(--color-foreground-subtle)]">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {items.map((inv) => (
            <tr key={inv.id} className="hover:bg-[var(--color-surface-muted)] cursor-pointer" onClick={() => router.push(`/invoices/${inv.id}`)}>
              <td className="px-4 py-3 font-mono text-[var(--color-foreground)]">{inv.invoiceNumber}</td>
              <td className="px-4 py-3"><StatusBadge status={inv.status} entity="invoice" /></td>
              <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{formatDate(inv.invoiceDate)}</td>
              <td className="px-4 py-3 text-[var(--color-foreground-muted)]">{inv.dueDate ? formatDate(inv.dueDate) : "—"}</td>
              <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--color-foreground)]">{formatINR(inv.totalAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteCustomer();
  const { data: customer, isLoading, isError, refetch } = useCustomer(id);
  useTrackRecentlyViewed(customer ? { id, label: customer.name, href: `/customers/${id}`, entityType: "Customer" } : null);

  async function handleDelete() {
    if (!customer) return;
    const ok = await confirm({
      title: "Deactivate Customer",
      message: `"${customer.name}" will be deactivated. Existing invoices and history are preserved.`,
      confirmLabel: "Deactivate",
      variant: "destructive",
    });
    if (ok) {
      deleteMutation.mutate(id, {
        onSuccess: () => router.push("/customers"),
      });
    }
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !customer) {
    return (
      <ErrorState
        description="Could not load customer details."
        retry={refetch}
        action={{ label: "Back to customers", onClick: () => router.push("/customers") }}
      />
    );
  }

  const actions = (
    <div className="flex items-center gap-2">
      <RoleGate roles={["ADMIN", "SALES"]}>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/customers/${id}/edit`)}
        >
          <Pencil size={14} aria-hidden="true" />
          Edit
        </Button>
      </RoleGate>

      <RoleGate roles={["ADMIN", "SALES"]}>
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
        title={customer.name}
        breadcrumb={[
          { label: "Customers", href: "/customers" },
          { label: customer.name },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <ActiveBadge isActive={customer.isActive} />
            {actions}
          </div>
        }
      />

      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Info</TabsTrigger>
          <TabsTrigger value="inquiries">Inquiries</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="outstanding">Outstanding</TabsTrigger>
          <TabsTrigger value="audit-log">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="mt-6">
          <InfoTab customer={customer} />
        </TabsContent>

        <TabsContent value="inquiries" className="mt-6">
          <InquiriesTab customerId={id} />
        </TabsContent>

        <TabsContent value="invoices" className="mt-6">
          <InvoicesTab customerId={id} />
        </TabsContent>

        <TabsContent value="outstanding" className="mt-6">
          <OutstandingTab customerId={id} creditLimit={customer.creditLimit} />
        </TabsContent>

        <TabsContent value="audit-log" className="mt-6">
          <AuditLogPanel entityType="Customer" entityId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
