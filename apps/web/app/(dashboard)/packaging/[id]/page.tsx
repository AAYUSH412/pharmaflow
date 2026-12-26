"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronRight, Download, ExternalLink, Loader2, Package, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { AuditLogPanel } from "@/components/shared/AuditLogPanel";
import { RoleGate } from "@/components/shared/RoleGate";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePackagingApproval, useDeletePackaging, useDeletePackagingFile } from "@/lib/queries/packaging";
import { useMe } from "@/lib/queries/auth";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate, formatDateTime } from "@/lib/format";
import type { PackagingStatus } from "@/types/packaging";
import { PACKAGING_STATUS_TRANSITIONS } from "@/types/packaging";
import { PackagingStatusBadge, PACKAGING_STATUS_CONFIG } from "../_components/PackagingStatusBadge";
import { PackagingStatusModal } from "../_components/PackagingStatusModal";
import { ApprovePackagingModal } from "../_components/ApprovePackagingModal";
import { UploadCDRModal } from "../_components/UploadCDRModal";

// Timeline — main workflow steps
const TIMELINE_STEPS: PackagingStatus[] = [
  "DRAFT", "ARTWORK_SUBMITTED", "UNDER_REVIEW", "APPROVED", "FINAL_APPROVED",
];

function PackagingTimeline({ status }: { status: PackagingStatus }) {
  const isRejected = status === "REJECTED";
  const currentIndex = TIMELINE_STEPS.indexOf(status);

  return (
    <div className="flex items-center gap-0 overflow-x-auto pb-1 pt-1 pl-1">
      {isRejected ? (
        <div className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-small font-medium border bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)] border-[var(--color-danger-tint)]">
          <Trash2 size={14} aria-hidden="true" />
          Rejected
        </div>
      ) : (
        TIMELINE_STEPS.map((step, idx) => {
          const isPast = currentIndex > idx;
          const isCurrent = currentIndex === idx;
          const cfg = PACKAGING_STATUS_CONFIG[step];
          return (
            <div key={step} className="flex items-center">
              <div className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-small font-medium whitespace-nowrap transition-colors",
                isCurrent ? cn(cfg.badge, "ring-1 ring-current/30") : "",
                isPast ? "text-[var(--color-success-foreground)] bg-[var(--color-success-tint)]" : "",
                !isCurrent && !isPast ? "text-[var(--color-foreground-subtle)] bg-transparent" : "",
              )}>
                {isPast && <Check size={12} aria-hidden="true" />}
                {isCurrent && <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} aria-hidden="true" />}
                {cfg.label}
              </div>
              {idx < TIMELINE_STEPS.length - 1 && (
                <ChevronRight
                  size={14}
                  className={cn(
                    "mx-0.5 shrink-0",
                    idx < currentIndex ? "text-[var(--color-success)]" : "text-[var(--color-foreground-subtle)]",
                  )}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

function formatBytes(bytes?: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function PackagingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: pkg, isLoading, isError, refetch } = usePackagingApproval(id);
  const { data: me } = useMe();
  const deleteMutation = useDeletePackaging();
  const deleteFileMutation = useDeletePackagingFile(id);
  const confirm = useConfirm();

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !pkg) return (
    <ErrorState
      description="Could not load packaging record."
      retry={refetch}
      action={{ label: "Back to packaging", onClick: () => router.push("/packaging") }}
    />
  );

  const nextStatuses = PACKAGING_STATUS_TRANSITIONS[pkg.status] ?? [];
  const canChangeStatus = nextStatuses.length > 0 && pkg.status !== "FINAL_APPROVED";
  const canFinalApprove = pkg.status === "APPROVED";
  const canUpload = !["FINAL_APPROVED", "REJECTED"].includes(pkg.status);
  const canDelete = pkg.status === "DRAFT";

  const userRole = me?.role;
  const isAdmin = userRole === "ADMIN";
  const isProduction = userRole === "PRODUCTION";

  // Who can see the delete button per file, based on packaging status
  const fileDeleteAllowed: boolean = (() => {
    if (["UNDER_REVIEW", "APPROVED", "FINAL_APPROVED"].includes(pkg.status)) return false;
    if (pkg.status === "DRAFT") return isAdmin || isProduction;
    // ARTWORK_SUBMITTED or REJECTED: admin only
    return isAdmin;
  })();

  const activeFileCount = pkg.files?.filter((f) => !f.deletedAt).length ?? 0;

  async function handleDeleteFile(fileId: string, fileName: string, version: string) {
    const isLastFile = activeFileCount <= 1;
    const message = isLastFile
      ? `"${version} — ${fileName}" is the only file. Upload a replacement before deleting it.`
      : pkg?.status === "DRAFT"
        ? `"${version} — ${fileName}" will be permanently deleted. This cannot be undone.`
        : `"${version} — ${fileName}" will be soft-deleted (audit record kept). Only ADMIN can perform this action.`;

    if (isLastFile) return; // guard — button should already be disabled, but belt+suspenders

    const ok = await confirm({
      title: "Delete File",
      message,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) deleteFileMutation.mutate(fileId);
  }

  function handleDeleteConfirm() {
    deleteMutation.mutate(id, { onSuccess: () => router.push("/packaging") });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Packaging — ${pkg.batch.batchNumber}`}
        description={pkg.batch.formulation.name}
        breadcrumb={[
          { label: "Packaging", href: "/packaging" },
          { label: pkg.batch.batchNumber },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <PackagingStatusBadge status={pkg.status} />
            <RoleGate roles={["ADMIN", "PRODUCTION"]}>
              {canUpload && (
                <Button size="sm" variant="outline" onClick={() => setUploadModalOpen(true)}>
                  <Upload size={13} aria-hidden="true" /> Upload File
                </Button>
              )}
              {canChangeStatus && (
                <Button size="sm" onClick={() => setStatusModalOpen(true)}>
                  <ArrowRight size={13} aria-hidden="true" /> Update Status
                </Button>
              )}
              {canFinalApprove && (
                <Button
                  size="sm"
                  className="bg-[var(--color-success)] hover:bg-[var(--color-success-foreground)] text-white"
                  onClick={() => setApproveModalOpen(true)}
                >
                  <Check size={13} aria-hidden="true" /> Final Approve
                </Button>
              )}
              {canDelete && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-[var(--color-danger-foreground)] border-[var(--color-danger-tint)] hover:bg-[var(--color-danger-tint)]"
                  onClick={() => setDeleteOpen(true)}
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending
                    ? <Loader2 size={13} className="animate-spin" />
                    : <Trash2 size={13} aria-hidden="true" />}
                  Delete
                </Button>
              )}
            </RoleGate>
          </div>
        }
      />

      {/* Status timeline */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
        <PackagingTimeline status={pkg.status} />
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="files">
            File Versions
            {(pkg._count?.files ?? pkg.files?.length ?? 0) > 0 && (
              <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 py-0 text-caption font-medium">
                {pkg._count?.files ?? pkg.files?.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* Details tab */}
        <TabsContent value="details" className="mt-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--color-border)]">
                <h2 className="text-h3">Packaging Details</h2>
              </div>
              <div className="px-5 py-4 space-y-3">
                {[
                  ["Batch", <span key="bn" className="font-mono font-medium">{pkg.batch.batchNumber}</span>],
                  ["Formulation", pkg.batch.formulation.name],
                  ["Status", <PackagingStatusBadge key="s" status={pkg.status} />],
                  ["Version", pkg.version ?? "—"],
                  ["Created", formatDateTime(pkg.createdAt)],
                  ["Last Updated", formatDateTime(pkg.updatedAt)],
                ].map(([label, value]) => (
                  <div key={label as string} className="flex justify-between text-small gap-4">
                    <span className="text-[var(--color-foreground-muted)] shrink-0">{label}</span>
                    <span className="font-medium text-right">{value as React.ReactNode}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Approval info */}
            {(pkg.approvedBy || pkg.approvedAt || pkg.rejectedReason) && (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--color-border)]">
                  <h2 className="text-h3">
                    {pkg.status === "REJECTED" ? "Rejection Details" : "Approval Details"}
                  </h2>
                </div>
                <div className="px-5 py-4 space-y-3">
                  {pkg.approvedBy && (
                    <div className="flex justify-between text-small gap-4">
                      <span className="text-[var(--color-foreground-muted)]">Approved By</span>
                      <span className="font-medium">{pkg.approvedBy}</span>
                    </div>
                  )}
                  {pkg.approvedAt && (
                    <div className="flex justify-between text-small gap-4">
                      <span className="text-[var(--color-foreground-muted)]">Approved At</span>
                      <span className="font-medium">{formatDateTime(pkg.approvedAt)}</span>
                    </div>
                  )}
                  {pkg.rejectedReason && (
                    <div className="space-y-1">
                      <p className="text-caption text-[var(--color-foreground-muted)] uppercase tracking-wide font-medium">Rejection Reason</p>
                      <p className="text-small text-[var(--color-danger-foreground)] whitespace-pre-wrap">{pkg.rejectedReason}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Notes */}
            {pkg.notes && (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden lg:col-span-2">
                <div className="px-5 py-3 border-b border-[var(--color-border)]">
                  <h2 className="text-h3">Notes</h2>
                </div>
                <div className="px-5 py-4">
                  <p className="text-small text-[var(--color-foreground)] whitespace-pre-wrap">{pkg.notes}</p>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* File versions tab */}
        <TabsContent value="files" className="mt-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
              <h2 className="text-h3">Artwork File Versions</h2>
              {canUpload && (
                <RoleGate roles={["ADMIN", "PRODUCTION"]}>
                  <Button size="sm" variant="outline" onClick={() => setUploadModalOpen(true)}>
                    <Upload size={13} aria-hidden="true" /> Upload New Version
                  </Button>
                </RoleGate>
              )}
            </div>
            {!pkg.files || pkg.files.length === 0 ? (
              <div className="px-5 py-10 flex flex-col items-center gap-3 text-center">
                <Package size={32} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                <p className="text-small text-[var(--color-foreground-subtle)]">No files uploaded yet.</p>
                {canUpload && (
                  <RoleGate roles={["ADMIN", "PRODUCTION"]}>
                    <Button size="sm" variant="outline" onClick={() => setUploadModalOpen(true)}>
                      <Upload size={13} aria-hidden="true" /> Upload First File
                    </Button>
                  </RoleGate>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {[...pkg.files].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((file) => (
                  <div key={file.id} className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[var(--color-surface-muted)] transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-small font-medium text-[var(--color-primary)]">
                          {file.version}
                        </span>
                        <span className="text-small text-[var(--color-foreground)] truncate">
                          {file.fileName}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-caption text-[var(--color-foreground-subtle)]">
                          {formatDate(file.createdAt)}
                        </span>
                        <span className="text-caption font-mono text-[var(--color-foreground-subtle)]">
                          {formatBytes(file.fileSize)}
                        </span>
                        {file.notes && (
                          <span className="text-caption text-[var(--color-foreground-muted)] truncate max-w-xs">
                            {file.notes}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1"
                        onClick={() => window.open(file.fileUrl, "_blank", "noopener,noreferrer")}
                        aria-label={`Open ${file.fileName}`}
                      >
                        <ExternalLink size={13} aria-hidden="true" />
                        Open
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1"
                        onClick={() => {
                          const a = document.createElement("a");
                          a.href = file.fileUrl;
                          a.download = file.fileName;
                          a.click();
                        }}
                        aria-label={`Download ${file.fileName}`}
                      >
                        <Download size={13} aria-hidden="true" />
                        Download
                      </Button>

                      {fileDeleteAllowed && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-[var(--color-foreground-subtle)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-tint)]"
                          onClick={() => handleDeleteFile(file.id, file.fileName, file.version)}
                          disabled={activeFileCount <= 1 || deleteFileMutation.isPending}
                          aria-label={`Delete ${file.fileName}`}
                          title={activeFileCount <= 1 ? "Upload a replacement before deleting the only file" : `Delete ${file.version}`}
                        >
                          {deleteFileMutation.isPending && deleteFileMutation.variables === file.id
                            ? <Loader2 size={13} className="animate-spin" />
                            : <Trash2 size={13} aria-hidden="true" />}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* Audit log tab */}
        <TabsContent value="audit" className="mt-4">
          <AuditLogPanel entityType="PackagingApproval" entityId={id} />
        </TabsContent>
      </Tabs>

      {/* Modals */}
      {statusModalOpen && (
        <PackagingStatusModal
          open={statusModalOpen}
          onClose={() => setStatusModalOpen(false)}
          packaging={pkg}
        />
      )}

      {approveModalOpen && (
        <ApprovePackagingModal
          open={approveModalOpen}
          onClose={() => setApproveModalOpen(false)}
          packaging={pkg}
        />
      )}

      <UploadCDRModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        packagingId={id}
        batchNumber={pkg.batch.batchNumber}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete packaging record"
        message="This will permanently delete the packaging record and all uploaded files from storage. This cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        loading={deleteMutation.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
