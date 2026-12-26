"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Package, Pencil, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { PDFButton } from "@/components/shared/PDFButton";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate, formatINR } from "@/lib/format";
import { useDeletePurchaseOrder, usePurchaseOrder } from "@/lib/queries/purchase-orders";
import { useTrackRecentlyViewed } from "@/hooks/useRecentlyViewed";
import { cn } from "@/lib/utils";
import type { POStatus } from "@/types/purchase-order";
import { POStatusBadge } from "../_components/POStatusBadge";
import { POStatusModal } from "../_components/POStatusModal";
import { POStatusTimeline } from "../_components/POStatusTimeline";
import { ReceivePOModal } from "../_components/ReceivePOModal";

const TERMINAL: POStatus[] = ["COMPLETED", "CANCELLED"];
const RECEIVABLE: POStatus[] = ["CONFIRMED", "PARTIAL_DELIVERY"];

function ProgressBar({ received, total }: { received: number; total: number }) {
  const pct = total > 0 ? Math.min((received / total) * 100, 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 rounded-full bg-[var(--color-surface-muted)]">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            pct >= 100 ? "bg-[var(--color-success)]" : "bg-[var(--color-primary)]",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-caption text-[var(--color-foreground-subtle)] tabular-nums w-12 text-right">
        {received}/{total}
      </span>
    </div>
  );
}

export default function PurchaseOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const deleteMutation = useDeletePurchaseOrder();

  const [statusModal, setStatusModal] = useState<{ open: boolean; target: POStatus }>({
    open: false, target: "SENT",
  });
  const [receiveOpen, setReceiveOpen] = useState(false);

  const { data: po, isLoading, isError, refetch } = usePurchaseOrder(id);
  useTrackRecentlyViewed(po ? { id, label: po.poNumber, href: `/purchase-orders/${id}`, entityType: "Purchase Order" } : null);

  function openStatus(target: POStatus) {
    setStatusModal({ open: true, target });
  }

  async function handleDelete() {
    const ok = await confirm({
      title: "Delete Purchase Order",
      message: `"${po!.poNumber}" will be permanently deleted.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) {
      deleteMutation.mutate(id, {
        onSuccess: () => {
          queryClient.removeQueries({ queryKey: ["purchase-orders", "detail", id] });
          router.replace("/purchase-orders");
        },
      });
    }
  }

  if (isLoading) return <DetailSkeleton sections={3} />;

  if (isError || !po) return (
    <ErrorState
      description="Could not load purchase order."
      retry={refetch}
      action={{ label: "Back to purchase orders", onClick: () => router.push("/purchase-orders") }}
    />
  );

  const status = po.status;
  const isDraft = status === "DRAFT";
  const isTerminal = TERMINAL.includes(status);
  const canReceive = RECEIVABLE.includes(status);
  const hasPdf = !!po.pdfUrl;
  const items = po.items ?? [];

  const actions = (
    <div className="flex items-center gap-2">
      <POStatusBadge status={status} />

      {/* DRAFT: Edit + Send to Supplier + PDF */}
      {isDraft && (
        <>
          <RoleGate roles={["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS"]}>
            {hasPdf && <PDFButton entity="po" entityId={id} existingUrl={po.pdfUrl} size="sm" />}
          </RoleGate>
          <RoleGate roles={["ADMIN", "SALES"]}>
            <Button variant="outline" size="sm" onClick={() => router.push(`/purchase-orders/${id}/edit`)}>
              <Pencil size={13} aria-hidden="true" /> Edit
            </Button>
            <Button size="sm" onClick={() => openStatus("SENT")}>
              Send to Supplier
            </Button>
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

      {/* SENT: Confirm + Cancel */}
      {status === "SENT" && (
        <>
          <RoleGate roles={["ADMIN", "SALES", "PRODUCTION"]}>
            {hasPdf && <PDFButton entity="po" entityId={id} existingUrl={po.pdfUrl} size="sm" />}
            <Button size="sm" onClick={() => openStatus("CONFIRMED")}>
              Mark Confirmed
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="More actions">
                  <MoreHorizontal size={14} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <RoleGate roles={["ADMIN", "SALES"]}>
                  <DropdownMenuItem
                    onClick={() => openStatus("CANCELLED")}
                    className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]"
                  >
                    Cancel PO
                  </DropdownMenuItem>
                </RoleGate>
              </DropdownMenuContent>
            </DropdownMenu>
          </RoleGate>
        </>
      )}

      {/* CONFIRMED / PARTIAL_DELIVERY: Receive + PDF + more */}
      {canReceive && (
        <>
          <RoleGate roles={["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS"]}>
            {hasPdf && <PDFButton entity="po" entityId={id} existingUrl={po.pdfUrl} size="sm" />}
          </RoleGate>
          <RoleGate roles={["ADMIN", "PRODUCTION"]}>
            <Button size="sm" onClick={() => setReceiveOpen(true)}>
              <Package size={13} aria-hidden="true" />
              Receive Goods
            </Button>
          </RoleGate>
          <RoleGate roles={["ADMIN", "SALES"]}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="More actions">
                  <MoreHorizontal size={14} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => openStatus("COMPLETED")} className="text-small gap-2">
                  Mark as Completed
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => openStatus("CANCELLED")}
                  className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]"
                >
                  Cancel PO
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </RoleGate>
        </>
      )}

      {/* COMPLETED / CANCELLED: PDF only */}
      {isTerminal && hasPdf && (
        <RoleGate roles={["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS"]}>
          <PDFButton entity="po" entityId={id} existingUrl={po.pdfUrl} size="sm" />
        </RoleGate>
      )}


      {/* Generate PDF for DRAFT/SENT if not yet generated */}
      {!isTerminal && !hasPdf && (
        <RoleGate roles={["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS"]}>
          <PDFButton
            entity="po"
            entityId={id}
            generated={false}
            size="sm"
            onGenerated={() => {
              queryClient.invalidateQueries({ queryKey: ["purchase-orders", "detail", id] });
            }}
          />
        </RoleGate>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={po.poNumber}
        description={`${po.supplier.name}${po.expectedDate ? ` · Expected ${formatDate(po.expectedDate)}` : ""}`}
        breadcrumb={[
          { label: "Purchase Orders", href: "/purchase-orders" },
          { label: po.poNumber },
        ]}
        actions={actions}
      />

      <POStatusTimeline status={status} />

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-4 space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

            {/* PO Info */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
              <div className="px-5 py-3">
                <p className="text-small font-semibold text-[var(--color-foreground)]">Order Information</p>
              </div>
              <div className="px-5 py-4 space-y-2.5">
                {([
                  ["Supplier", po.supplier.name],
                  po.supplier.gstin ? ["GSTIN", po.supplier.gstin] : null,
                  po.supplier.contactPerson ? ["Contact", po.supplier.contactPerson] : null,
                  po.supplier.phone ? ["Phone", po.supplier.phone] : null,
                  ["Order date", formatDate(po.orderDate)],
                  po.expectedDate ? ["Expected delivery", formatDate(po.expectedDate)] : null,
                  po.placeOfSupply ? ["Place of supply", po.placeOfSupply] : null,
                  ["GST type", po.isIntraState ? "Intra-state (CGST + SGST)" : "Inter-state (IGST)"],
                  po.isReverseCharge ? ["Reverse charge", "Applicable"] : null,
                ] as Array<[string, string] | null>).filter((r): r is [string, string] => r !== null).map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 text-small">
                    <span className="text-[var(--color-foreground-muted)]">{label}</span>
                    <span className="font-medium text-right">{value}</span>
                  </div>
                ))}
              </div>

              {po.supplier.address && (
                <div className="px-5 py-4">
                  <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-1">
                    Supplier Address
                  </p>
                  <p className="text-small text-[var(--color-foreground-muted)]">
                    {[po.supplier.address, po.supplier.city, po.supplier.state].filter(Boolean).join(", ")}
                  </p>
                </div>
              )}

              {/* Transport / eWay bill */}
              {(po.transportName || po.eWayBillNo || po.transportVehicleNo) && (
                <div className="px-5 py-4 space-y-2.5">
                  <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-1">
                    Transport &amp; eWay Bill
                  </p>
                  {([
                    po.transportName ? ["Transporter", po.transportName] : null,
                    po.transportMode ? ["Mode", po.transportMode] : null,
                    po.transportVehicleNo ? ["Vehicle No.", po.transportVehicleNo] : null,
                    po.eWayBillNo ? ["eWay Bill No.", po.eWayBillNo] : null,
                  ] as Array<[string, string] | null>).filter((r): r is [string, string] => r !== null).map(([label, value]) => (
                    <div key={label} className="flex justify-between text-small">
                      <span className="text-[var(--color-foreground-muted)]">{label}</span>
                      <span className="font-medium font-mono">{value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Amount Summary */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
              <div className="px-5 py-3">
                <p className="text-small font-semibold text-[var(--color-foreground)]">Amount Summary</p>
                <p className="text-caption text-[var(--color-foreground-subtle)]">
                  {po.isIntraState ? "Intra-state — CGST + SGST" : "Inter-state — IGST"}
                </p>
              </div>
              <div className="px-5 py-4 space-y-2">
                {([
                  ["Subtotal", formatINR(po.subtotal)],
                  po.discount ? ["Discount", `−${formatINR(po.discount)}`] : null,
                  po.isIntraState ? ["CGST", formatINR(po.cgstAmount)] : null,
                  po.isIntraState ? ["SGST", formatINR(po.sgstAmount)] : null,
                  !po.isIntraState ? ["IGST", formatINR(po.igstAmount)] : null,
                  po.shippingCost ? ["Shipping", formatINR(po.shippingCost)] : null,
                ] as Array<[string, string] | null>).filter((r): r is [string, string] => r !== null).map(([label, value]) => (
                  <div key={label} className="flex justify-between text-small text-[var(--color-foreground-muted)]">
                    <span>{label}</span>
                    <span className="font-mono">{value}</span>
                  </div>
                ))}
              </div>
              <div className="px-5 py-4">
                <div className="flex justify-between items-baseline">
                  <span className="text-body font-semibold">Total</span>
                  <span className="font-mono text-h2 font-semibold">
                    {po.totalValue != null ? formatINR(po.totalValue) : "—"}
                  </span>
                </div>
                {po.paidAmount > 0 && (
                  <>
                    <div className="mt-2 flex justify-between text-small">
                      <span className="text-[var(--color-foreground-muted)]">Paid</span>
                      <span className="font-mono font-medium text-[var(--color-success-foreground)]">
                        {formatINR(po.paidAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-small pt-1 mt-1 border-t border-[var(--color-border)]">
                      <span className="font-medium text-[var(--color-foreground-muted)]">Balance</span>
                      <span className="font-mono font-semibold">
                        {formatINR(Math.max(0, (po.totalValue ?? 0) - po.paidAmount))}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)]">
              <p className="text-small font-semibold text-[var(--color-foreground)]">
                Line Items{" "}
                <span className="font-normal text-[var(--color-foreground-subtle)]">({items.length})</span>
              </p>
              {canReceive && (
                <RoleGate roles={["ADMIN", "PRODUCTION"]}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1.5 text-caption"
                    onClick={() => setReceiveOpen(true)}
                  >
                    <Package size={12} aria-hidden="true" /> Receive Goods
                  </Button>
                </RoleGate>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px]">
                <thead>
                  <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
                    {["#", "Product / Material", "HSN", "Qty", "Unit", "Unit Price", "GST%", "Amount", "Received"].map((h) => (
                      <th
                        key={h}
                        className={cn(
                          "px-4 py-2.5 text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]",
                          ["Qty", "Unit Price", "GST%", "Amount"].includes(h) ? "text-right" : "text-left",
                        )}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => {
                    const isFullyReceived = item.receivedQty >= item.quantity;
                    return (
                      <tr
                        key={item.id}
                        className={cn(
                          "border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-surface-muted)] transition-colors",
                          isFullyReceived && "opacity-60",
                        )}
                      >
                        <td className="px-4 py-3 text-small text-[var(--color-foreground-subtle)]">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <p className="text-small font-medium">{item.productName}</p>
                          {item.spec && (
                            <p className="text-caption text-[var(--color-foreground-subtle)]">{item.spec}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-small text-[var(--color-foreground-muted)]">
                          {item.hsnCode ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-small">{item.quantity}</td>
                        <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)]">{item.unit}</td>
                        <td className="px-4 py-3 text-right font-mono text-small">{formatINR(item.unitPrice)}</td>
                        <td className="px-4 py-3 text-right text-small text-[var(--color-foreground-muted)]">
                          {item.gstRate}%
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-small font-medium">
                          {formatINR(item.amount)}
                        </td>
                        <td className="px-4 py-3 min-w-[140px]">
                          <ProgressBar received={item.receivedQty} total={item.quantity} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes */}
          {po.notes && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
              <p className="text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] mb-2">Notes</p>
              <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-line">{po.notes}</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="audit" className="mt-4">
          <AuditLogPanel entityType="purchase_order" entityId={id} />
        </TabsContent>
      </Tabs>

      {/* Status Modal */}
      <POStatusModal
        open={statusModal.open}
        onOpenChange={(v) => setStatusModal((s) => ({ ...s, open: v }))}
        poId={id}
        poNumber={po.poNumber}
        currentStatus={status}
        targetStatus={statusModal.target}
      />

      {/* Receive Goods Modal */}
      {items.length > 0 && (
        <ReceivePOModal
          open={receiveOpen}
          onOpenChange={setReceiveOpen}
          poId={id}
          poNumber={po.poNumber}
          items={items}
        />
      )}
    </div>
  );
}
