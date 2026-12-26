"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { Truck } from "lucide-react";
import { useCreatePurchaseOrder, useNextPONumber } from "@/lib/queries/purchase-orders";
import { useSuppliers } from "@/lib/queries/suppliers";
import { DependencyGate } from "@/components/shared/DependencyGate";
import type { POFormValues } from "@/schemas/purchase-order";
import { POForm } from "../_components/POForm";

export default function NewPurchaseOrderPage() {
  const router = useRouter();
  const createMutation = useCreatePurchaseOrder();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const { data: nextNumber } = useNextPONumber();
  const { data: suppliersData } = useSuppliers({ limit: 1 });
  const hasSuppliers = (suppliersData?.meta?.total ?? 1) > 0;

  async function handleSubmit(data: POFormValues) {
    const po = await createMutation.mutateAsync({
      supplierId: data.supplierId,
      expectedDate: data.expectedDate ? new Date(data.expectedDate).toISOString() : undefined,
      discount: data.discount > 0 ? data.discount : undefined,
      shippingCost: data.shippingCost > 0 ? data.shippingCost : undefined,
      placeOfSupply: data.placeOfSupply || undefined,
      notes: data.notes || undefined,
      isReverseCharge: data.isReverseCharge,
      transportName: data.transportName || undefined,
      transportMode: data.transportMode || undefined,
      transportVehicleNo: data.transportVehicleNo || undefined,
      eWayBillNo: data.eWayBillNo || undefined,
      items: data.items.map((item) => ({
        rawMaterialId: item.rawMaterialId || undefined,
        productName: item.productName,
        hsnCode: item.hsnCode || undefined,
        spec: item.spec || undefined,
        make: item.make || undefined,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        gstRate: item.gstRate,
      })),
    });
    setIsRedirecting(true);
    router.push(`/purchase-orders/${po!.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Purchase Order"
        description={nextNumber ? `Next number: ${nextNumber}` : "Create a new purchase order for your supplier."}
        breadcrumb={[
          { label: "Purchase Orders", href: "/purchase-orders" },
          { label: "New PO" },
        ]}
      />
      <DependencyGate
        isEmpty={!hasSuppliers}
        icon={Truck}
        title="No suppliers yet"
        description="You need at least one active supplier before creating a purchase order."
        createHref="/suppliers/new"
        createLabel="Add First Supplier"
      >
        <POForm
          mode="create"
          onSubmit={handleSubmit}
          isSubmitting={createMutation.isPending || isRedirecting}
        />
      </DependencyGate>
    </div>
  );
}
