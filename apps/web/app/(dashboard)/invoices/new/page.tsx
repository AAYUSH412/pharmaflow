"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { Users } from "lucide-react";
import { useCreateInvoice, useNextInvoiceNumber } from "@/lib/queries/invoices";
import { useCustomers } from "@/lib/queries/customers";
import { DependencyGate } from "@/components/shared/DependencyGate";
import type { InvoiceFormValues } from "@/schemas/invoice";
import { InvoiceForm } from "../_components/InvoiceForm";

export default function NewInvoicePage() {
  const router = useRouter();
  const createMutation = useCreateInvoice();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const { data: nextNumber } = useNextInvoiceNumber();
  const { data: customersData } = useCustomers({ limit: 1 });
  const hasCustomers = (customersData?.meta?.total ?? 1) > 0;

  async function handleSubmit(data: InvoiceFormValues) {
    const inv = await createMutation.mutateAsync({
      customerId: data.customerId,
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
    setIsRedirecting(true);
    router.push(`/invoices/${inv!.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Invoice"
        description={nextNumber ? `Next number: ${nextNumber}` : "Create a new GST-compliant tax invoice."}
        breadcrumb={[
          { label: "Invoices", href: "/invoices" },
          { label: "New Invoice" },
        ]}
      />
      <DependencyGate
        isEmpty={!hasCustomers}
        icon={Users}
        title="No customers yet"
        description="You need at least one active customer before creating an invoice."
        createHref="/customers/new"
        createLabel="Add First Customer"
      >
        <InvoiceForm
          mode="create"
          onSubmit={handleSubmit}
          isSubmitting={createMutation.isPending || isRedirecting}
        />
      </DependencyGate>
    </div>
  );
}
