"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { PDFButton } from "@/components/shared/PDFButton";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate, formatINR } from "@/lib/format";
import { useDeleteInvoice, useInvoice } from "@/lib/queries/invoices";
import { useTrackRecentlyViewed } from "@/hooks/useRecentlyViewed";
import { cn } from "@/lib/utils";
import { InvoiceFinalizeButton } from "../_components/InvoiceFinalizeButton";
import { InvoiceStatusBadge } from "../_components/InvoiceStatusBadge";
import { InvoiceStatusTimeline } from "../_components/InvoiceStatusTimeline";

function InfoRow({ label, value, mono }: { label: string; value?: string | null; mono?: boolean }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4 text-small">
      <span className="text-[var(--color-foreground-muted)]">{label}</span>
      <span className={cn("font-medium text-right", mono && "font-mono")}>{value}</span>
    </div>
  );
}

export default function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const deleteMutation = useDeleteInvoice();

  const { data: inv, isLoading, isError, refetch } = useInvoice(id);
  useTrackRecentlyViewed(inv ? { id, label: inv.invoiceNumber, href: `/invoices/${id}`, entityType: "Invoice" } : null);

  function invalidateInvoice() {
    queryClient.invalidateQueries({ queryKey: ["invoices", "detail", id] });
    queryClient.invalidateQueries({ queryKey: ["invoices", "list"] });
  }

  async function handleDelete() {
    const ok = await confirm({
      title: "Delete Invoice",
      message: `"${inv!.invoiceNumber}" will be permanently deleted. This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) {
      deleteMutation.mutate(id, {
        onSuccess: () => {
          queryClient.removeQueries({ queryKey: ["invoices", "detail", id] });
          router.replace("/invoices");
        },
      });
    }
  }

  if (isLoading) return <DetailSkeleton sections={3} />;

  if (isError || !inv) return (
    <ErrorState
      description="Could not load invoice."
      retry={refetch}
      action={{ label: "Back to invoices", onClick: () => router.push("/invoices") }}
    />
  );

  const isDraft = inv.status === "DRAFT";
  const isFinalized = inv.status === "FINALIZED";
  const isPaid = isFinalized && inv.paidAmount >= inv.totalAmount;
  const isOverdue = inv.dueDate
    ? new Date(inv.dueDate) < new Date() && isFinalized && !isPaid
    : false;
  const hasPdf = !!inv.pdfUrl;

  const actions = (
    <div className="flex items-center gap-2">
      <InvoiceStatusBadge status={inv.status} />
      {isPaid && (
        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success)]" aria-hidden="true" />
          Paid
        </span>
      )}

      {/* DRAFT actions */}
      {isDraft && (
        <>
          <RoleGate roles={["ADMIN", "SALES"]}>
            <Button variant="outline" size="sm" onClick={() => router.push(`/invoices/${id}/edit`)}>
              <Pencil size={13} aria-hidden="true" /> Edit
            </Button>
          </RoleGate>

          <RoleGate roles={["ADMIN", "SALES", "ACCOUNTS"]}>
            <InvoiceFinalizeButton
              invoiceId={id}
              invoiceNumber={inv.invoiceNumber}
              totalAmount={inv.totalAmount}
              onFinalized={invalidateInvoice}
            />
          </RoleGate>

          <RoleGate roles={["ADMIN"]}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="More actions">
                  <MoreHorizontal size={14} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem
                  onClick={handleDelete}
                  className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]"
                >
                  <Trash2 size={13} aria-hidden="true" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </RoleGate>
        </>
      )}

      {/* FINALIZED / CANCELLED — download PDF if available */}
      {(isFinalized || inv.status === "CANCELLED") && hasPdf && (
        <RoleGate roles={["ADMIN", "SALES", "ACCOUNTS"]}>
          <PDFButton entity="invoice" entityId={id} existingUrl={inv.pdfUrl} size="sm" />
        </RoleGate>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={inv.invoiceNumber}
        description={`${inv.customer.name}${isOverdue ? " · Overdue" : ""}`}
        breadcrumb={[
          { label: "Invoices", href: "/invoices" },
          { label: inv.invoiceNumber },
        ]}
        actions={actions}
      />

      <InvoiceStatusTimeline status={inv.status} />

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-4 space-y-5">
          {/* Header info grid */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

            {/* Customer + Invoice Info */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
              <div className="px-5 py-3">
                <p className="text-small font-semibold text-[var(--color-foreground)]">Invoice Information</p>
              </div>
              <div className="px-5 py-4 space-y-2.5">
                <InfoRow label="Customer" value={inv.customer.name} />
                {inv.customer.gstin && (
                  <InfoRow label="GSTIN" value={inv.customer.gstin} mono />
                )}
                <InfoRow label="Invoice date" value={formatDate(inv.invoiceDate)} />
                {inv.dueDate && (
                  <div className="flex justify-between gap-4 text-small">
                    <span className="text-[var(--color-foreground-muted)]">Due date</span>
                    <span className={cn("font-medium", isOverdue && "text-[var(--color-danger)]")}>
                      {formatDate(inv.dueDate)}{isOverdue && " · Overdue"}
                    </span>
                  </div>
                )}
                <InfoRow label="Place of supply" value={inv.placeOfSupply ?? undefined} mono />
                <InfoRow label="GST type" value={inv.isIntraState ? "Intra-state (CGST + SGST)" : "Inter-state (IGST)"} />
                {inv.reverseCharge && (
                  <div className="flex justify-between text-small">
                    <span className="text-[var(--color-foreground-muted)]">Reverse charge</span>
                    <span className="font-medium text-[var(--color-warning-foreground)]">Applicable</span>
                  </div>
                )}
                {inv.financialYear && (
                  <InfoRow label="Financial year" value={`FY ${inv.financialYear}`} />
                )}
                {inv.paymentTerm && (
                  <InfoRow label="Payment terms" value={inv.paymentTerm} />
                )}
              </div>

              {/* Billing / Shipping address */}
              {(inv.billingAddress || inv.shippingAddress) && (
                <div className="px-5 py-4 space-y-3">
                  {inv.billingAddress && (
                    <div>
                      <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-1">
                        Bill To
                      </p>
                      <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-line">
                        {inv.billingAddress}
                      </p>
                    </div>
                  )}
                  {inv.shippingAddress && (
                    <div>
                      <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-1">
                        Ship To
                      </p>
                      <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-line">
                        {inv.shippingAddress}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* eWay bill / dispatch */}
              {(inv.eWayBillNo || inv.vehicleNo || inv.dispatchDate) && (
                <div className="px-5 py-4 space-y-2.5">
                  <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-1">
                    eWay Bill &amp; Dispatch
                  </p>
                  <InfoRow label="eWay Bill No." value={inv.eWayBillNo ?? undefined} mono />
                  <InfoRow label="Dispatch date" value={inv.dispatchDate ? formatDate(inv.dispatchDate) : undefined} />
                  <InfoRow label="Vehicle No." value={inv.vehicleNo ?? undefined} mono />
                </div>
              )}
            </div>

            {/* GST Totals */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
              <div className="px-5 py-3">
                <p className="text-small font-semibold text-[var(--color-foreground)]">Amount Summary</p>
                <p className="text-caption text-[var(--color-foreground-subtle)]">
                  {inv.isIntraState ? "Intra-state — CGST + SGST" : "Inter-state — IGST"}
                </p>
              </div>
              <div className="px-5 py-4 space-y-2">
                <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatINR(inv.subtotal)}</span>
                </div>
                {inv.discount != null && inv.discount > 0 && (
                  <div className="flex justify-between text-small text-[var(--color-danger-foreground)]">
                    <span>Discount</span>
                    <span className="font-mono">−{formatINR(inv.discount)}</span>
                  </div>
                )}
                {inv.isIntraState ? (
                  <>
                    <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
                      <span>CGST</span>
                      <span className="font-mono">{formatINR(inv.cgstAmount)}</span>
                    </div>
                    <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
                      <span>SGST</span>
                      <span className="font-mono">{formatINR(inv.sgstAmount)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
                    <span>IGST</span>
                    <span className="font-mono">{formatINR(inv.igstAmount)}</span>
                  </div>
                )}
                {inv.shippingCost != null && inv.shippingCost > 0 && (
                  <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
                    <span>Shipping</span>
                    <span className="font-mono">{formatINR(inv.shippingCost)}</span>
                  </div>
                )}
                {inv.roundingAmount !== 0 && (
                  <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
                    <span>Rounding</span>
                    <span className="font-mono">{inv.roundingAmount > 0 ? "+" : ""}{formatINR(inv.roundingAmount)}</span>
                  </div>
                )}
              </div>
              <div className="px-5 py-4">
                <div className="flex justify-between items-baseline">
                  <span className="text-body font-semibold text-[var(--color-foreground)]">Total</span>
                  <span className="font-mono text-h2 font-semibold text-[var(--color-foreground)]">
                    {formatINR(inv.totalAmount)}
                  </span>
                </div>
                {inv.paidAmount > 0 && (
                  <div className="mt-2 flex justify-between text-small">
                    <span className="text-[var(--color-foreground-muted)]">Amount paid</span>
                    <span className="font-mono font-medium text-[var(--color-success-foreground)]">
                      {formatINR(inv.paidAmount)}
                    </span>
                  </div>
                )}
                {inv.paidAmount > 0 && (
                  <div className="flex justify-between text-small mt-1 pt-2 border-t border-[var(--color-border)]">
                    <span className={cn(
                      "font-medium",
                      isOverdue ? "text-[var(--color-danger)]" : "text-[var(--color-foreground-muted)]",
                    )}>
                      Balance due
                    </span>
                    <span className={cn(
                      "font-mono font-semibold",
                      isOverdue ? "text-[var(--color-danger)]" : "text-[var(--color-foreground)]",
                    )}>
                      {formatINR(Math.max(0, inv.totalAmount - inv.paidAmount))}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Line Items table */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <div className="px-5 py-3 border-b border-[var(--color-border)]">
              <p className="text-small font-semibold text-[var(--color-foreground)]">
                Line Items <span className="font-normal text-[var(--color-foreground-subtle)]">({inv.items?.length ?? 0})</span>
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px]">
                <thead>
                  <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                    <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">#</th>
                    <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">Product</th>
                    <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">HSN</th>
                    <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">Qty</th>
                    <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">Unit</th>
                    <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">Unit Price</th>
                    <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">GST%</th>
                    <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(inv.items ?? []).map((item, idx) => (
                    <tr key={item.id} className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-surface-muted)] transition-colors">
                      <td className="px-4 py-3 text-small text-[var(--color-foreground-subtle)]">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <p className="text-small font-medium text-[var(--color-foreground)]">{item.productName}</p>
                        {item.spec && <p className="text-caption text-[var(--color-foreground-subtle)]">{item.spec}</p>}
                      </td>
                      <td className="px-4 py-3 font-mono text-small text-[var(--color-foreground-muted)]">
                        {item.hsnCode ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-small">{item.quantity}</td>
                      <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)]">{item.unit}</td>
                      <td className="px-4 py-3 text-right font-mono text-small">{formatINR(item.unitPrice)}</td>
                      <td className="px-4 py-3 text-right text-small text-[var(--color-foreground-muted)]">{item.gstRate}%</td>
                      <td className="px-4 py-3 text-right font-mono text-small font-medium">{formatINR(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes */}
          {inv.notes && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
              <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-2">Notes</p>
              <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-line">{inv.notes}</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="audit" className="mt-4">
          <AuditLogPanel entityType="invoice" entityId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
