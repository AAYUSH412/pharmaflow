"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useInvoice, useUpdateInvoice } from "@/lib/queries/invoices";
import { InvoiceForm } from "../../_components/InvoiceForm";
import type { InvoiceFormValues } from "@/schemas/invoice";

export default function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: inv, isLoading, isError, refetch } = useInvoice(id);
  const updateMutation = useUpdateInvoice(id);

  async function handleSubmit(data: InvoiceFormValues) {
    await updateMutation.mutateAsync({
      invoiceDate: new Date(data.invoiceDate).toISOString(),
      dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : undefined,
      discount: data.discount > 0 ? data.discount : undefined,
      shippingCost: data.shippingCost > 0 ? data.shippingCost : undefined,
      placeOfSupply: data.placeOfSupply || undefined,
      shippingAddress: data.shippingAddress || undefined,
      notes: data.notes || undefined,
      reverseCharge: data.reverseCharge,
      eWayBillNo: data.eWayBillNo || undefined,
      dispatchDate: data.dispatchDate ? new Date(data.dispatchDate).toISOString() : undefined,
      vehicleNo: data.vehicleNo || undefined,
      items: data.items.map((item) => ({
        productName: item.productName,
        productId: item.productId || undefined,
        hsnCode: item.hsnCode || undefined,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        gstRate: item.gstRate,
      })),
    });
    router.push(`/invoices/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !inv) return (
    <ErrorState
      description="Could not load invoice."
      retry={refetch}
      action={{ label: "Back to invoices", onClick: () => router.push("/invoices") }}
    />
  );

  if (inv.status !== "DRAFT") return (
    <ErrorState
      description={`Invoice ${inv.invoiceNumber} is ${inv.status} and cannot be edited. Only DRAFT invoices can be modified.`}
      action={{ label: "Back to invoice", onClick: () => router.push(`/invoices/${id}`) }}
    />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Invoice"
        description={`Editing ${inv.invoiceNumber}`}
        breadcrumb={[
          { label: "Invoices", href: "/invoices" },
          { label: inv.invoiceNumber, href: `/invoices/${id}` },
          { label: "Edit" },
        ]}
      />
      <InvoiceForm
        mode="edit"
        defaultValues={inv}
        onSubmit={handleSubmit}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
