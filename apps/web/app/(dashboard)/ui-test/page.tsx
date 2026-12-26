"use client";

import { useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RoleBadge } from "@/components/shared/RoleBadge";
import { TableSkeleton } from "@/components/shared/skeletons/TableSkeleton";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { CardSkeleton } from "@/components/shared/skeletons/CardSkeleton";
import { useConfirm } from "@/hooks/useConfirm";
import { toast } from "sonner";

export default function UITestPage() {
  const confirm = useConfirm();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    const ok = await confirm({
      title: "Delete Supplier",
      message: "This action cannot be undone. The supplier and all related records will be permanently removed.",
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) toast.success("Supplier deleted.");
  }

  async function handleReject() {
    const ok = await confirm({
      title: "Reject Quotation",
      message: "Please provide a reason for rejecting this quotation.",
      confirmLabel: "Reject",
      variant: "destructive",
      reasonRequired: true,
    });
    if (ok) toast.success("Quotation rejected.");
  }

  return (
    <div className="space-y-10 pb-16">

      {/* PageHeader */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Page Header</h2>
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <PageHeader
            title="Suppliers"
            description="Manage your raw material suppliers and vendor relationships."
            breadcrumb={[{ label: "Dashboard", href: "/dashboard" }, { label: "Suppliers" }]}
            actions={
              <>
                <Button variant="outline" size="sm">Export</Button>
                <Button size="sm"><Plus size={14} aria-hidden="true" /> Add Supplier</Button>
              </>
            }
          />
        </div>
      </section>

      {/* StatusBadge */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Status Badges</h2>
        <div className="flex flex-wrap gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <StatusBadge status="DRAFT"      entity="invoice"    />
          <StatusBadge status="FINALIZED"  entity="invoice"    />
          <StatusBadge status="PAID"       entity="invoice"    />
          <StatusBadge status="OVERDUE"    entity="invoice"    />
          <StatusBadge status="CANCELLED"  entity="invoice"    />
          <StatusBadge status="SENT"       entity="quotation"  />
          <StatusBadge status="ACCEPTED"   entity="quotation"  />
          <StatusBadge status="REJECTED"   entity="quotation"  />
          <StatusBadge status="IN_PROGRESS" entity="batch"     />
          <StatusBadge status="QC_PENDING"  entity="batch"     />
          <StatusBadge status="QC_APPROVED" entity="batch"     />
          <StatusBadge status="COMPLETED"   entity="batch"     />
          <StatusBadge status="ARTWORK_SUBMITTED" entity="packaging" />
          <StatusBadge status="CONFIRMED"  entity="po"         />
          <StatusBadge status="PARTIAL_DELIVERY" entity="po"   />
        </div>
      </section>

      {/* RoleBadge */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Role Badges</h2>
        <div className="flex flex-wrap gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <RoleBadge role="ADMIN"      />
          <RoleBadge role="SALES"      />
          <RoleBadge role="PRODUCTION" />
          <RoleBadge role="ACCOUNTS"   />
          <RoleBadge role="VIEWER"     />
        </div>
      </section>

      {/* ConfirmDialog */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Confirm Dialog</h2>
        <div className="flex gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <Button variant="outline" onClick={handleDelete}>
            <Trash2 size={14} aria-hidden="true" /> Delete (destructive)
          </Button>
          <Button variant="outline" onClick={handleReject}>
            Reject (with reason)
          </Button>
        </div>
      </section>

      {/* EmptyState */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Empty State</h2>
        <EmptyState
          icon={Users}
          title="No suppliers yet"
          description="Add your first supplier to start creating purchase orders and managing procurement."
          action={{ label: "+ Add Supplier", onClick: () => toast.info("Add supplier clicked.") }}
        />
      </section>

      {/* ErrorState */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Error State</h2>
        <ErrorState
          description="Could not load suppliers. Please check your connection and try again."
          retry={() => toast.info("Retry clicked.")}
          action={{ label: "Go back", onClick: () => toast.info("Go back clicked.") }}
        />
      </section>

      {/* Card Skeletons */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Card Skeleton</h2>
        <div className="grid grid-cols-4 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </section>

      {/* Table Skeleton */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Table Skeleton</h2>
        <TableSkeleton rows={5} columns={5} />
      </section>

      {/* Detail Skeleton */}
      <section>
        <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)]">Detail Skeleton</h2>
        <DetailSkeleton sections={2} />
      </section>

    </div>
  );
}
