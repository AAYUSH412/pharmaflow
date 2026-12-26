"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2, Calendar, ChevronDown, FileText, Globe,
  Mail, MoreHorizontal, Pencil, Phone, Trash2, User,
} from "lucide-react";
import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { PDFButton } from "@/components/shared/PDFButton";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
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
import { useDeleteQuotation, useQuotation } from "@/lib/queries/quotations";
import { useTrackRecentlyViewed } from "@/hooks/useRecentlyViewed";
import { cn } from "@/lib/utils";
import type { Quotation, QuotationStatus } from "@/types/quotation";
import { QUOTATION_VALID_TRANSITIONS } from "@/types/quotation";
import { QUOT_STATUS_CONFIG, QuotationStatusBadge } from "../_components/QuotationStatusBadge";
import { QuotationStatusModal } from "../_components/QuotationStatusModal";

// ─── Status action buttons ─────────────────────────────────────────────────────
const PRIMARY_NEXT: Partial<Record<QuotationStatus, QuotationStatus>> = {
  DRAFT: "SENT",
  SENT: "VIEWED",
  VIEWED: "ACCEPTED",
};

const NEXT_LABEL: Partial<Record<QuotationStatus, string>> = {
  SENT: "Mark Sent",
  VIEWED: "Mark Viewed",
  ACCEPTED: "Mark Accepted",
};

function StatusActions({ q, onRefetch }: { q: Quotation; onRefetch: () => void }) {
  const [modalTarget, setModalTarget] = useState<QuotationStatus | null>(null);
  const valid = QUOTATION_VALID_TRANSITIONS[q.status] ?? [];
  const primaryNext = PRIMARY_NEXT[q.status];
  const otherStatuses = valid.filter((s) => s !== primaryNext);
  const hasPDF = !!q.pdfUrl;
  const canShowPDF = q.status !== "DRAFT";

  if (valid.length === 0 && !canShowPDF) return null;

  return (
    <>
      <div className="flex items-center gap-2 flex-wrap">
        {/* PDF button — shown for SENT and beyond */}
        {canShowPDF && (
          <PDFButton
            entity="quotation"
            entityId={q.id}
            generated={hasPDF}
            size="sm"
            onGenerated={onRefetch}
          />
        )}

        {/* Primary status action */}
        {primaryNext && (
          <RoleGate roles={["ADMIN", "SALES"]}>
            <Button size="sm" onClick={() => setModalTarget(primaryNext)}>
              → {NEXT_LABEL[primaryNext] ?? `Move to ${QUOT_STATUS_CONFIG[primaryNext]?.label}`}
            </Button>
          </RoleGate>
        )}

        {/* Other transitions dropdown */}
        {otherStatuses.length > 0 && (
          <RoleGate roles={["ADMIN", "SALES"]}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Other actions">
                  Other <ChevronDown size={12} className="ml-1" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {otherStatuses.map((s) => {
                  const cfg = QUOT_STATUS_CONFIG[s];
                  return (
                    <DropdownMenuItem
                      key={s}
                      onClick={() => setModalTarget(s)}
                      className={cn(
                        "gap-2 text-small",
                        (s === "REJECTED" || s === "EXPIRED") && "text-[var(--color-danger)] focus:text-[var(--color-danger)]",
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} aria-hidden="true" />
                      {cfg.label}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </RoleGate>
        )}

        {/* DRAFT: generate PDF to trigger "Send" flow */}
        {q.status === "DRAFT" && (
          <PDFButton entity="quotation" entityId={q.id} generated={false} size="sm" onGenerated={onRefetch} />
        )}
      </div>

      {modalTarget && (
        <QuotationStatusModal
          open={!!modalTarget}
          onOpenChange={(open) => !open && setModalTarget(null)}
          quotationId={q.id}
          quotationNumber={q.quotationNumber}
          currentStatus={q.status}
          targetStatus={modalTarget}
        />
      )}
    </>
  );
}

// ─── GST totals card ──────────────────────────────────────────────────────────
function TotalsCard({ q }: { q: Quotation }) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
      <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Financial Summary</h3>
      <dl className="space-y-2 text-small">
        <div className="flex justify-between text-[var(--color-foreground-muted)]">
          <span>Subtotal</span>
          <span className="font-mono">{formatINR(q.subtotal)}</span>
        </div>
        {q.discount != null && q.discount > 0 && (
          <div className="flex justify-between text-[var(--color-danger-foreground)]">
            <span>Discount</span>
            <span className="font-mono">−{formatINR(q.discount)}</span>
          </div>
        )}
        {q.isIntraState ? (
          <>
            <div className="flex justify-between text-[var(--color-foreground-muted)]">
              <span>CGST</span>
              <span className="font-mono">{formatINR(q.cgstAmount)}</span>
            </div>
            <div className="flex justify-between text-[var(--color-foreground-muted)]">
              <span>SGST</span>
              <span className="font-mono">{formatINR(q.sgstAmount)}</span>
            </div>
          </>
        ) : (
          <div className="flex justify-between text-[var(--color-foreground-muted)]">
            <span>IGST</span>
            <span className="font-mono">{formatINR(q.igstAmount)}</span>
          </div>
        )}
        {q.shippingCost != null && q.shippingCost > 0 && (
          <div className="flex justify-between text-[var(--color-foreground-muted)]">
            <span>Shipping</span>
            <span className="font-mono">{formatINR(q.shippingCost)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-[var(--color-border)] pt-2 font-semibold text-[var(--color-foreground)]">
          <span>Total</span>
          <span className="font-mono text-h3">{formatINR(q.totalValue)}</span>
        </div>
      </dl>
      <p className="text-caption text-[var(--color-foreground-subtle)]">
        {q.isIntraState ? "Intra-state supply (CGST + SGST)" : "Inter-state supply (IGST)"}
        {" · "}Place of supply: {q.placeOfSupply}
      </p>
    </div>
  );
}

// ─── Details tab ──────────────────────────────────────────────────────────────
function DetailsTab({ q }: { q: Quotation }) {
  const c = q.customer;
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* Customer */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Customer</h3>
        <dl className="space-y-2">
          <div className="flex items-center gap-2">
            <User size={13} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
            <span className="text-small font-medium text-[var(--color-foreground)]">{c.name}</span>
          </div>
          {c.email && (
            <div className="flex items-center gap-2">
              <Mail size={13} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
              <a href={`mailto:${c.email}`} className="text-small text-[var(--color-foreground-muted)] hover:underline">{c.email}</a>
            </div>
          )}
          {c.phone && (
            <div className="flex items-center gap-2">
              <Phone size={13} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
              <span className="text-small text-[var(--color-foreground-muted)]">{c.phone}</span>
            </div>
          )}
          {c.city && (
            <div className="flex items-center gap-2">
              <Building2 size={13} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
              <span className="text-small text-[var(--color-foreground-muted)]">{c.city}</span>
            </div>
          )}
        </dl>
      </div>

      {/* Quotation info */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Quotation Info</h3>
        <dl className="space-y-2">
          <div className="flex items-center gap-2">
            <FileText size={13} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
            <span className="font-mono text-small text-[var(--color-foreground)]">{q.quotationNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar size={13} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
            <div>
              <span className="text-small text-[var(--color-foreground-muted)]">Valid until: </span>
              <span className={cn(
                "text-small font-medium",
                new Date(q.validUntil) < new Date() && q.status === "DRAFT"
                  ? "text-[var(--color-danger)]"
                  : "text-[var(--color-foreground)]",
              )}>
                {formatDate(q.validUntil)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Globe size={13} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
            <span className="text-small text-[var(--color-foreground-muted)]">
              FY {q.financialYear} · Place of supply: {q.placeOfSupply}
            </span>
          </div>
          {q.inquiry && (
            <div className="flex items-center gap-2">
              <span className="text-caption text-[var(--color-foreground-subtle)]">Inquiry:</span>
              <span className="font-mono text-caption text-[var(--color-foreground-muted)]">{q.inquiry.inquiryNumber}</span>
            </div>
          )}
          {q.invoice && (
            <div className="flex items-center gap-2">
              <span className="text-caption text-[var(--color-foreground-subtle)]">Invoice:</span>
              <span className="font-mono text-caption text-[var(--color-foreground-muted)]">{q.invoice.invoiceNumber}</span>
            </div>
          )}
        </dl>
        <div className="border-t border-[var(--color-border)] pt-2 flex items-center gap-4 text-caption text-[var(--color-foreground-subtle)]">
          <span>Created {formatDate(q.createdAt)}</span>
          <span>·</span>
          <span>Updated {formatDate(q.updatedAt)}</span>
        </div>
      </div>

      {/* GST Totals */}
      <TotalsCard q={q} />

      {/* Notes */}
      {q.notes && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-2">
          <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">Notes</h3>
          <p className="text-small text-[var(--color-foreground-muted)] whitespace-pre-wrap">{q.notes}</p>
        </div>
      )}
    </div>
  );
}

// ─── Items tab ─────────────────────────────────────────────────────────────────
function ItemsTab({ q }: { q: Quotation }) {
  const items = q.items ?? [];
  if (items.length === 0) return (
    <p className="py-8 text-center text-small text-[var(--color-foreground-muted)]">No items on this quotation.</p>
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full min-w-[800px]">
        <thead>
          <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
            {["#", "Product / Material", "Spec", "Qty", "Unit", "Unit price", "GST %", "HSN", "Taxable value", "Amount"].map((h) => (
              <th key={h} className="px-4 py-2.5 text-left text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)] whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id} className="border-t border-[var(--color-border)] hover:bg-[var(--color-surface-muted)] transition-colors">
              <td className="px-4 py-3 text-caption text-[var(--color-foreground-subtle)]">{idx + 1}</td>
              <td className="px-4 py-3 text-small font-medium text-[var(--color-foreground)]">{item.productName}</td>
              <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)]">{item.spec ?? "—"}</td>
              <td className="px-4 py-3 font-mono text-small text-right">{item.quantity}</td>
              <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)]">{item.unit}</td>
              <td className="px-4 py-3 font-mono text-small text-right">{formatINR(item.unitPrice)}</td>
              <td className="px-4 py-3 font-mono text-small text-right">{item.gstRate}%</td>
              <td className="px-4 py-3 font-mono text-small text-[var(--color-foreground-muted)]">{item.hsnCode ?? "—"}</td>
              <td className="px-4 py-3 font-mono text-small text-right text-[var(--color-foreground-muted)]">{formatINR(item.taxableValue)}</td>
              <td className="px-4 py-3 font-mono text-small text-right font-medium text-[var(--color-foreground)]">{formatINR(item.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-[var(--color-border)] bg-[var(--color-surface-muted)]">
            <td colSpan={8} className="px-4 py-3 text-small font-semibold text-right text-[var(--color-foreground)]">Total</td>
            <td className="px-4 py-3 font-mono text-small text-right font-semibold text-[var(--color-foreground)]">
              {formatINR(q.subtotal)}
            </td>
            <td className="px-4 py-3 font-mono text-small text-right font-bold text-[var(--color-foreground)]">
              {formatINR(q.totalValue)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteQuotation();
  const { data: q, isLoading, isError, refetch } = useQuotation(id);
  useTrackRecentlyViewed(q ? { id, label: q.quotationNumber, href: `/quotations/${id}`, entityType: "Quotation" } : null);

  async function handleDelete() {
    if (!q || q.status !== "DRAFT") return;
    const ok = await confirm({
      title: "Delete Quotation",
      message: `"${q.quotationNumber}" will be permanently deleted. Only DRAFT quotations can be deleted.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) {
      deleteMutation.mutate(id, { onSuccess: () => router.push("/quotations") });
    }
  }

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !q) return (
    <ErrorState description="Could not load quotation." retry={refetch}
      action={{ label: "Back to quotations", onClick: () => router.push("/quotations") }} />
  );

  const isDraft = q.status === "DRAFT";
  const itemCount = q.items?.length ?? q._count?.items ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={q.quotationNumber}
        description={`${q.customer.name} · ${itemCount} item${itemCount !== 1 ? "s" : ""}`}
        breadcrumb={[{ label: "Quotations", href: "/quotations" }, { label: q.quotationNumber }]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <QuotationStatusBadge status={q.status} />
            <StatusActions q={q} onRefetch={refetch} />

            {isDraft && (
              <RoleGate roles={["ADMIN", "SALES"]}>
                <Button variant="outline" size="sm" onClick={() => router.push(`/quotations/${id}/edit`)}>
                  <Pencil size={14} aria-hidden="true" /> Edit
                </Button>
              </RoleGate>
            )}

            {isDraft && (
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
                      <Trash2 size={13} aria-hidden="true" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </RoleGate>
            )}
          </div>
        }
      />

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="items">
            Items{itemCount > 0 && <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 text-micro">{itemCount}</span>}
          </TabsTrigger>
          <TabsTrigger value="audit-log">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-6">
          <DetailsTab q={q} />
        </TabsContent>

        <TabsContent value="items" className="mt-6">
          <ItemsTab q={q} />
        </TabsContent>

        <TabsContent value="audit-log" className="mt-6">
          <AuditLogPanel entityType="Quotation" entityId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
