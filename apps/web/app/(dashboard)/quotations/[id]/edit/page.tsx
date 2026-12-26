"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useQuotation, useUpdateQuotation } from "@/lib/queries/quotations";
import { QuotationForm } from "../../_components/QuotationForm";
import type { QuotationFormValues } from "@/schemas/quotation";

export default function EditQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: q, isLoading, isError, refetch } = useQuotation(id);
  const updateMutation = useUpdateQuotation(id);

  async function handleSubmit(data: QuotationFormValues) {
    await updateMutation.mutateAsync({
      validUntil: new Date(data.validUntil).toISOString(),
      discount: data.discount > 0 ? data.discount : undefined,
      shippingCost: data.shippingCost > 0 ? data.shippingCost : undefined,
      placeOfSupply: data.placeOfSupply || undefined,
      notes: data.notes || undefined,
      items: data.items.map((item) => ({
        productName: item.productName,
        quantity: item.quantity,
        unit: item.unit,
        spec: item.spec || undefined,
        unitPrice: item.unitPrice,
        gstRate: item.gstRate,
        hsnCode: item.hsnCode || undefined,
        make: item.make || undefined,
        notes: item.notes || undefined,
      })),
    });
    router.push(`/quotations/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !q) return (
    <ErrorState description="Could not load quotation." retry={refetch}
      action={{ label: "Back to quotations", onClick: () => router.push("/quotations") }} />
  );

  if (q.status !== "DRAFT") return (
    <ErrorState
      description={`Quotation ${q.quotationNumber} is ${q.status} and cannot be edited. Only DRAFT quotations can be modified.`}
      action={{ label: "Back to quotation", onClick: () => router.push(`/quotations/${id}`) }}
    />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Quotation"
        description={`Editing ${q.quotationNumber}`}
        breadcrumb={[
          { label: "Quotations", href: "/quotations" },
          { label: q.quotationNumber, href: `/quotations/${id}` },
          { label: "Edit" },
        ]}
      />
      <QuotationForm
        mode="edit"
        defaultValues={q}
        onSubmit={handleSubmit}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
