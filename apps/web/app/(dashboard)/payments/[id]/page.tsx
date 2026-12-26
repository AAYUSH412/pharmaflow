"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate, formatINR } from "@/lib/format";
import { useDeletePayment, usePayment } from "@/lib/queries/payments";
import { PAYMENT_METHOD_LABELS } from "@/types/payment";
import { PaymentTypeBadge } from "../_components/PaymentBadge";

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4 text-small py-2 border-b border-[var(--color-border)] last:border-0">
      <span className="text-[var(--color-foreground-muted)]">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}

export default function PaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const deleteMutation = useDeletePayment();
  const { data: payment, isLoading, isError, refetch } = usePayment(id);

  async function handleDelete() {
    const ok = await confirm({
      title: "Delete Payment",
      message: `"${payment!.paymentNumber}" (${formatINR(payment!.amount)}) will be deleted and the linked balance will be reversed.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) {
      deleteMutation.mutate(id, {
        onSuccess: () => {
          queryClient.removeQueries({ queryKey: ["payments", "detail", id] });
          router.replace("/payments");
        },
      });
    }
  }

  if (isLoading) return <DetailSkeleton sections={1} />;

  if (isError || !payment) return (
    <ErrorState
      description="Could not load payment."
      retry={refetch}
      action={{ label: "Back to payments", onClick: () => router.push("/payments") }}
    />
  );

  const entityName = payment.customer?.name ?? payment.supplier?.name ?? "—";
  const linkedLabel = payment.invoice
    ? `Invoice ${payment.invoice.invoiceNumber}`
    : payment.purchaseOrder
    ? `PO ${payment.purchaseOrder.poNumber}`
    : null;

  const actions = (
    <RoleGate roles={["ADMIN", "ACCOUNTS"]}>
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
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={payment.paymentNumber}
        description={`${entityName}${linkedLabel ? ` · ${linkedLabel}` : ""}`}
        breadcrumb={[
          { label: "Payments", href: "/payments" },
          { label: payment.paymentNumber },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <PaymentTypeBadge type={payment.type} />
            {actions}
          </div>
        }
      />

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="audit-log">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 max-w-2xl">
            {/* Payment details */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <div className="px-5 py-3 border-b border-[var(--color-border)]">
                <p className="text-small font-semibold">Payment Details</p>
              </div>
              <div className="px-5 py-2">
                <InfoRow label="Date" value={formatDate(payment.paymentDate)} />
                <InfoRow label="Method" value={payment.paymentMethod ? PAYMENT_METHOD_LABELS[payment.paymentMethod] : null} />
                <InfoRow label="Reference" value={payment.referenceNumber} />
                <InfoRow label={payment.type === "RECEIPT" ? "Customer" : "Supplier"} value={entityName} />
                <InfoRow label="Linked to" value={linkedLabel} />
                <InfoRow label="Notes" value={payment.notes} />
              </div>
              <div className="px-5 py-4 border-t border-[var(--color-border)] flex justify-between">
                <span className="text-body font-semibold">Amount</span>
                <span className="font-mono text-h2 font-semibold">{formatINR(payment.amount)}</span>
              </div>
            </div>

            {/* Linked invoice/PO balance */}
            {(payment.invoice || payment.purchaseOrder) && (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                <div className="px-5 py-3 border-b border-[var(--color-border)]">
                  <p className="text-small font-semibold">
                    {payment.invoice ? "Invoice Balance" : "PO Balance"}
                  </p>
                </div>
                <div className="px-5 py-2">
                  {payment.invoice && (
                    <>
                      <InfoRow label="Invoice #" value={payment.invoice.invoiceNumber} />
                      <InfoRow label="Invoice total" value={formatINR(payment.invoice.totalAmount)} />
                      <InfoRow label="Paid (incl. this)" value={formatINR(payment.invoice.paidAmount)} />
                      <InfoRow label="Remaining" value={formatINR(Math.max(0, payment.invoice.totalAmount - payment.invoice.paidAmount))} />
                    </>
                  )}
                  {payment.purchaseOrder && (
                    <>
                      <InfoRow label="PO #" value={payment.purchaseOrder.poNumber} />
                      <InfoRow label="PO total" value={payment.purchaseOrder.totalValue != null ? formatINR(payment.purchaseOrder.totalValue) : "—"} />
                      <InfoRow label="Paid (incl. this)" value={formatINR(payment.purchaseOrder.paidAmount)} />
                      <InfoRow label="Remaining" value={formatINR(Math.max(0, (payment.purchaseOrder.totalValue ?? 0) - payment.purchaseOrder.paidAmount))} />
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="audit-log" className="mt-6">
          <AuditLogPanel entityType="Payment" entityId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
