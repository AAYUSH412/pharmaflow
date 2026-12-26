"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { Users } from "lucide-react";
import { useCreateQuotation } from "@/lib/queries/quotations";
import { useCustomers } from "@/lib/queries/customers";
import { DependencyGate } from "@/components/shared/DependencyGate";
import { QuotationForm } from "../_components/QuotationForm";
import type { QuotationFormValues } from "@/schemas/quotation";

export default function NewQuotationPage() {
  const router = useRouter();
  const createMutation = useCreateQuotation();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const { data: customersData } = useCustomers({ limit: 1 });
  const hasCustomers = (customersData?.meta?.total ?? 1) > 0;

  async function handleSubmit(data: QuotationFormValues) {
    const q = await createMutation.mutateAsync({
      customerId: data.customerId,
      inquiryId: data.inquiryId || undefined,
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
    setIsRedirecting(true);
    router.push(`/quotations/${q.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Quotation"
        description="Create a quotation to send to a customer."
        breadcrumb={[{ label: "Quotations", href: "/quotations" }, { label: "New Quotation" }]}
      />
      <DependencyGate
        isEmpty={!hasCustomers}
        icon={Users}
        title="No customers yet"
        description="You need at least one active customer before creating a quotation."
        createHref="/customers/new"
        createLabel="Add First Customer"
      >
        <QuotationForm mode="create" onSubmit={handleSubmit} isSubmitting={createMutation.isPending || isRedirecting} />
      </DependencyGate>
    </div>
  );
}
