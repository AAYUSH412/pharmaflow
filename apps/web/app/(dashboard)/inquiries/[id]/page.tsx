"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown, Mail, MapPin, MoreHorizontal, Pencil, Phone, Trash2, User,
} from "lucide-react";
import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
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
import { useDeleteInquiry, useInquiry } from "@/lib/queries/inquiries";
import { cn } from "@/lib/utils";
import type { Inquiry, InquiryStatus } from "@/types/inquiry";
import { VALID_TRANSITIONS } from "@/types/inquiry";
import { FollowUpThread } from "../_components/FollowUpThread";
import { InquiryStatusBadge, STATUS_CONFIG } from "../_components/InquiryStatusBadge";
import { StatusActionModal } from "../_components/StatusActionModal";
import { StatusTimeline } from "../_components/StatusTimeline";

// ─── Status action buttons ─────────────────────────────────────────────────────
function StatusActions({ inquiry }: { inquiry: Inquiry }) {
  const [modalTarget, setModalTarget] = useState<InquiryStatus | null>(null);
  const validNextStatuses = VALID_TRANSITIONS[inquiry.status] ?? [];

  if (validNextStatuses.length === 0) return null;

  // Natural "next step" for primary button
  const PRIMARY_NEXT: Partial<Record<InquiryStatus, InquiryStatus>> = {
    NEW: "CONTACTED",
    CONTACTED: "QUOTATION_SENT",
    QUOTATION_SENT: "NEGOTIATING",
    NEGOTIATING: "CONFIRMED",
    CONFIRMED: "CLOSED_WON",
  };
  const primaryNext = PRIMARY_NEXT[inquiry.status];
  const otherNextStatuses = validNextStatuses.filter((s) => s !== primaryNext);

  return (
    <>
      <div className="flex items-center gap-2">
        {primaryNext && (
          <RoleGate roles={["ADMIN", "SALES"]}>
            <Button size="sm" onClick={() => setModalTarget(primaryNext)}>
              → Move to {STATUS_CONFIG[primaryNext]?.label}
            </Button>
          </RoleGate>
        )}

        {otherNextStatuses.length > 0 && (
          <RoleGate roles={["ADMIN", "SALES"]}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Other status options">
                  Other <ChevronDown size={12} className="ml-1" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {otherNextStatuses.map((s) => {
                  const cfg = STATUS_CONFIG[s];
                  return (
                    <DropdownMenuItem
                      key={s}
                      onClick={() => setModalTarget(s)}
                      className={cn(
                        "gap-2 text-small",
                        s === "CLOSED_LOST" && "text-[var(--color-danger)] focus:text-[var(--color-danger)]",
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
      </div>

      {modalTarget && (
        <StatusActionModal
          open={!!modalTarget}
          onOpenChange={(open) => !open && setModalTarget(null)}
          inquiryId={inquiry.id}
          inquiryNumber={inquiry.inquiryNumber}
          currentStatus={inquiry.status}
          targetStatus={modalTarget}
        />
      )}
    </>
  );
}

// ─── Info tab ─────────────────────────────────────────────────────────────────
function InfoTab({ inquiry }: { inquiry: Inquiry }) {
  const c = inquiry.customer;
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* Customer card */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h3 className="text-h3 font-semibold">Customer</h3>
        <dl className="space-y-2">
          <div>
            <dt className="text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">Name</dt>
            <dd className="flex items-center gap-1.5 text-small text-[var(--color-foreground)]">
              <User size={13} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
              {c.name}
            </dd>
          </div>
          {c.contactPerson && (
            <div>
              <dt className="text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">Contact</dt>
              <dd className="text-small text-[var(--color-foreground)]">{c.contactPerson}</dd>
            </div>
          )}
          {c.email && (
            <div>
              <dt className="text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">Email</dt>
              <dd className="flex items-center gap-1.5 text-small text-[var(--color-foreground)]">
                <Mail size={13} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                <a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a>
              </dd>
            </div>
          )}
          {c.phone && (
            <div>
              <dt className="text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">Phone</dt>
              <dd className="flex items-center gap-1.5 text-small text-[var(--color-foreground)]">
                <Phone size={13} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                {c.phone}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {/* Inquiry details */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h3 className="text-h3 font-semibold">Inquiry Details</h3>
        <dl className="space-y-2">
          <div>
            <dt className="text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">Number</dt>
            <dd className="font-mono text-small text-[var(--color-foreground)]">{inquiry.inquiryNumber}</dd>
          </div>
          <div>
            <dt className="text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">Subject</dt>
            <dd className="text-small text-[var(--color-foreground)]">{inquiry.subject}</dd>
          </div>
          {inquiry.description && (
            <div>
              <dt className="text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">Description</dt>
              <dd className="text-small text-[var(--color-foreground-muted)] whitespace-pre-wrap">{inquiry.description}</dd>
            </div>
          )}
        </dl>
        <div className="flex items-center gap-4 pt-2 text-caption text-[var(--color-foreground-subtle)] border-t border-[var(--color-border)]">
          <span>Created {formatDate(inquiry.createdAt)}</span>
          <span>·</span>
          <span>Updated {formatDate(inquiry.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Items tab ─────────────────────────────────────────────────────────────────
function ItemsTab({ inquiry }: { inquiry: Inquiry }) {
  const items = inquiry.items ?? [];
  if (items.length === 0) return (
    <p className="py-8 text-center text-small text-[var(--color-foreground-muted)]">No items on this inquiry.</p>
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full">
        <thead>
          <tr className="bg-[var(--color-surface-muted)]">
            {["#", "Product / Material", "Qty", "Unit", "Target price", "Notes"].map((h) => (
              <th key={h} className="px-4 py-2.5 text-left text-caption uppercase tracking-wide text-[var(--color-foreground-subtle)]">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id} className="border-t border-[var(--color-border)] hover:bg-[var(--color-surface-muted)] transition-colors">
              <td className="px-4 py-3 text-caption text-[var(--color-foreground-subtle)]">{idx + 1}</td>
              <td className="px-4 py-3 text-small font-medium text-[var(--color-foreground)]">{item.productName}</td>
              <td className="px-4 py-3 font-mono text-small text-right">{item.quantity}</td>
              <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)]">{item.unit}</td>
              <td className="px-4 py-3 font-mono text-small text-right text-[var(--color-foreground-muted)]">
                {item.targetPrice != null ? formatINR(item.targetPrice) : "—"}
              </td>
              <td className="px-4 py-3 text-small text-[var(--color-foreground-muted)] max-w-[200px] truncate">
                {item.notes ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function InquiryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteInquiry();
  const { data: inquiry, isLoading, isError, refetch } = useInquiry(id);

  async function handleDelete() {
    if (!inquiry) return;
    const isLocked = ["CONFIRMED", "CLOSED_WON", "CLOSED_LOST"].includes(inquiry.status);
    if (isLocked) return;
    const ok = await confirm({
      title: "Delete Inquiry",
      message: `"${inquiry.inquiryNumber}" will be permanently deleted.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) {
      deleteMutation.mutate(id, { onSuccess: () => router.push("/inquiries") });
    }
  }

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !inquiry) return (
    <ErrorState description="Could not load inquiry." retry={refetch}
      action={{ label: "Back to inquiries", onClick: () => router.push("/inquiries") }} />
  );

  const isLocked = ["CONFIRMED", "CLOSED_WON", "CLOSED_LOST"].includes(inquiry.status);
  const followUpCount = inquiry.followUps?.length ?? inquiry._count?.followUps ?? 0;
  const itemCount = inquiry.items?.length ?? inquiry._count?.items ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={inquiry.subject}
        description={inquiry.inquiryNumber}
        breadcrumb={[{ label: "Inquiries", href: "/inquiries" }, { label: inquiry.inquiryNumber }]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <InquiryStatusBadge status={inquiry.status} />
            <StatusActions inquiry={inquiry} />
            <RoleGate roles={["ADMIN", "SALES"]}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push(`/inquiries/${id}/edit`)}
                disabled={isLocked}
                title={isLocked ? "Cannot edit a locked inquiry" : undefined}
              >
                <Pencil size={14} aria-hidden="true" /> Edit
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
                    disabled={isLocked}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    {isLocked ? "Cannot delete (locked)" : "Delete"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </RoleGate>
          </div>
        }
      />

      {/* Status timeline */}
      <StatusTimeline status={inquiry.status} />

      {/* Tabs */}
      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Info</TabsTrigger>
          <TabsTrigger value="items">
            Items{itemCount > 0 && <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 text-micro">{itemCount}</span>}
          </TabsTrigger>
          <TabsTrigger value="follow-ups">
            Follow-ups{followUpCount > 0 && <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 text-micro">{followUpCount}</span>}
          </TabsTrigger>
          <TabsTrigger value="audit-log">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="mt-6">
          <InfoTab inquiry={inquiry} />
        </TabsContent>

        <TabsContent value="items" className="mt-6">
          <ItemsTab inquiry={inquiry} />
        </TabsContent>

        <TabsContent value="follow-ups" className="mt-6">
          <FollowUpThread followUps={inquiry.followUps ?? []} inquiryId={id} />
        </TabsContent>

        <TabsContent value="audit-log" className="mt-6">
          <AuditLogPanel entityType="Inquiry" entityId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
