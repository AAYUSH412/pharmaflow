"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { useCreateInquiry } from "@/lib/queries/inquiries";
import { InquiryForm } from "../_components/InquiryForm";
import type { InquiryFormValues } from "@/schemas/inquiry";

export default function NewInquiryPage() {
  const router = useRouter();
  const createMutation = useCreateInquiry();
  const [isRedirecting, setIsRedirecting] = useState(false);

  async function handleSubmit(data: InquiryFormValues) {
    const inquiry = await createMutation.mutateAsync({
      customerId: data.customerId,
      subject: data.subject,
      description: data.description || undefined,
      status: data.status,
      priority: data.priority,
      source: data.source,
      expectedDate: data.expectedDate || undefined,
      items: data.items.map((item) => ({
        productName: item.productName,
        quantity: item.quantity,
        unit: item.unit,
        estimatedPrice: item.targetPrice ?? undefined,
        remarks: item.notes || undefined,
      })),
    });
    setIsRedirecting(true);
    router.push(`/inquiries/${inquiry.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Inquiry"
        description="Record a new customer inquiry to track through your sales pipeline."
        breadcrumb={[{ label: "Inquiries", href: "/inquiries" }, { label: "New Inquiry" }]}
      />
      <InquiryForm mode="create" onSubmit={handleSubmit} isSubmitting={createMutation.isPending || isRedirecting} />
    </div>
  );
}
