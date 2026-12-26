"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useInquiry, useUpdateInquiry } from "@/lib/queries/inquiries";
import { InquiryForm } from "../../_components/InquiryForm";
import type { InquiryFormValues } from "@/schemas/inquiry";

export default function EditInquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: inquiry, isLoading, isError, refetch } = useInquiry(id);
  const updateMutation = useUpdateInquiry(id);

  async function handleSubmit(data: InquiryFormValues) {
    await updateMutation.mutateAsync({
      subject: data.subject,
      description: data.description || undefined,
      priority: data.priority,
      source: data.source,
      expectedDate: data.expectedDate || undefined,
    });
    router.push(`/inquiries/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !inquiry) return (
    <ErrorState description="Could not load inquiry." retry={refetch}
      action={{ label: "Back", onClick: () => router.push("/inquiries") }} />
  );

  const isLocked = ["CONFIRMED", "CLOSED_WON", "CLOSED_LOST"].includes(inquiry.status);
  if (isLocked) {
    return (
      <ErrorState
        description={`Inquiry ${inquiry.inquiryNumber} is locked (${inquiry.status}) and cannot be edited.`}
        action={{ label: "Back to inquiry", onClick: () => router.push(`/inquiries/${id}`) }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Inquiry"
        description={`Editing ${inquiry.inquiryNumber}`}
        breadcrumb={[
          { label: "Inquiries", href: "/inquiries" },
          { label: inquiry.inquiryNumber, href: `/inquiries/${id}` },
          { label: "Edit" },
        ]}
      />
      <InquiryForm
        mode="edit"
        defaultValues={inquiry}
        onSubmit={handleSubmit}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
