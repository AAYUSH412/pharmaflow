"use client";

import { useState } from "react";
import { Check, Mail, MessageSquare, Phone, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoleGate } from "@/components/shared/RoleGate";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDateTime } from "@/lib/format";
import { useDeleteFollowUp, useUpdateFollowUp } from "@/lib/queries/inquiries";
import { cn } from "@/lib/utils";
import type { FollowUp, FollowUpType } from "@/types/inquiry";
import { AddFollowUpModal } from "./AddFollowUpModal";

const TYPE_CONFIG: Record<FollowUpType, { icon: React.ElementType; color: string; label: string }> = {
  CALL:          { icon: Phone,        color: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",  label: "Call" },
  EMAIL:         { icon: Mail,         color: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",        label: "Email" },
  MEETING:       { icon: Users,        color: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]", label: "Meeting" },
  STATUS_UPDATE: { icon: MessageSquare, color: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]", label: "Status Update" },
};

function FollowUpCard({ followUp, inquiryId }: { followUp: FollowUp; inquiryId: string }) {
  const confirm = useConfirm();
  const deleteMutation = useDeleteFollowUp(followUp.id, inquiryId);
  const updateMutation = useUpdateFollowUp(followUp.id, inquiryId);
  const type = (followUp.type ?? "STATUS_UPDATE") as FollowUpType;
  const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.STATUS_UPDATE;
  const Icon = cfg.icon;

  async function handleDelete() {
    const ok = await confirm({
      title: "Delete follow-up",
      message: "This follow-up entry will be permanently removed.",
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate();
  }

  return (
    <div className="flex items-start gap-3">
      {/* Type icon */}
      <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", cfg.color)}>
        <Icon size={13} aria-hidden="true" />
      </div>

      {/* Content */}
      <div className="group flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("inline-flex items-center rounded px-1.5 py-0.5 text-micro font-medium", cfg.color)}>
              {cfg.label}
            </span>
            <span className="text-caption text-[var(--color-foreground-subtle)]">
              {formatDateTime(followUp.date)}
            </span>
            {followUp.completed && (
              <span className="inline-flex items-center gap-1 rounded bg-[var(--color-success-tint)] px-1.5 py-0.5 text-micro font-medium text-[var(--color-success-foreground)]">
                <Check size={9} aria-hidden="true" /> Done
              </span>
            )}
          </div>

          {/* Actions — visible on hover */}
          <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            {!followUp.completed && (
              <RoleGate roles={["ADMIN", "SALES"]}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-[var(--color-foreground-subtle)] hover:text-[var(--color-success-foreground)]"
                  onClick={() => updateMutation.mutate({ completed: true })}
                  aria-label="Mark as done"
                >
                  <Check size={12} aria-hidden="true" />
                </Button>
              </RoleGate>
            )}
            <RoleGate roles={["ADMIN", "SALES"]}>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 text-[var(--color-foreground-subtle)] hover:text-[var(--color-danger)]"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
                aria-label="Delete follow-up"
              >
                <Trash2 size={12} aria-hidden="true" />
              </Button>
            </RoleGate>
          </div>
        </div>

        {followUp.notes && (
          <p className="mt-1.5 text-small text-[var(--color-foreground)] whitespace-pre-wrap">
            {followUp.notes}
          </p>
        )}
      </div>
    </div>
  );
}

interface FollowUpThreadProps {
  followUps: FollowUp[];
  inquiryId: string;
}

export function FollowUpThread({ followUps, inquiryId }: FollowUpThreadProps) {
  const [addOpen, setAddOpen] = useState(false);

  // Sort oldest first (Slack-style: newest at bottom)
  const sorted = [...followUps].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  return (
    <div className="space-y-4">
      {sorted.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--color-border)] py-10 text-center">
          <MessageSquare size={28} className="mx-auto mb-2 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
          <p className="text-small font-medium text-[var(--color-foreground)]">No follow-ups yet</p>
          <p className="mt-1 text-caption text-[var(--color-foreground-subtle)]">
            Track calls, emails, and meetings here.
          </p>
        </div>
      ) : (
        <div className="relative space-y-4">
          {/* Vertical timeline line */}
          <div className="absolute left-4 top-4 bottom-4 w-px bg-[var(--color-border)]" aria-hidden="true" />
          <div className="space-y-5 pl-1">
            {sorted.map((fu) => (
              <FollowUpCard key={fu.id} followUp={fu} inquiryId={inquiryId} />
            ))}
          </div>
        </div>
      )}

      <RoleGate roles={["ADMIN", "SALES"]}>
        <Button variant="outline" size="sm" onClick={() => setAddOpen(true)}>
          <Plus size={13} /> Add Follow-up
        </Button>
      </RoleGate>

      <AddFollowUpModal open={addOpen} onOpenChange={setAddOpen} inquiryId={inquiryId} />
    </div>
  );
}
