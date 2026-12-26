"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { useCreateRawMaterial, useNextMaterialCode } from "@/lib/queries/raw-materials";
import type { RawMaterialFormValues } from "@/schemas/raw-material";
import { RawMaterialForm } from "../_components/RawMaterialForm";

export default function NewRawMaterialPage() {
  const router = useRouter();
  const createMutation = useCreateRawMaterial();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const { data: nextCode } = useNextMaterialCode();

  async function handleSubmit(data: RawMaterialFormValues) {
    const m = await createMutation.mutateAsync({
      name: data.name,
      code: data.code || undefined,
      category: data.category || undefined,
      unit: data.unit,
      hsnCode: data.hsnCode || undefined,
      defaultGstRate: data.defaultGstRate,
      supplierId: data.supplierId || undefined,
      unitPrice: data.unitPrice,
      currentStock: data.currentStock ?? 0,
      minStockLevel: data.minStockLevel,
      maxStockLevel: data.maxStockLevel,
      description: data.description || undefined,
      specifications: data.specifications || undefined,
      storageConditions: data.storageConditions || undefined,
      shelfLife: data.shelfLife,
    });
    setIsRedirecting(true);
    router.push(`/raw-materials/${m!.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Raw Material"
        description={nextCode ? `Next code: ${nextCode}` : "Add a new raw material to your catalog."}
        breadcrumb={[
          { label: "Raw Materials", href: "/raw-materials" },
          { label: "Add Material" },
        ]}
      />
      <RawMaterialForm
        mode="create"
        nextCode={nextCode}
        onSubmit={handleSubmit}
        isSubmitting={createMutation.isPending || isRedirecting}
      />
    </div>
  );
}
