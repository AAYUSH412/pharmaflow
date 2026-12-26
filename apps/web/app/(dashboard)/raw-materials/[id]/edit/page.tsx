"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useRawMaterial, useUpdateRawMaterial } from "@/lib/queries/raw-materials";
import { RawMaterialForm } from "../../_components/RawMaterialForm";
import type { RawMaterialFormValues } from "@/schemas/raw-material";

export default function EditRawMaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: m, isLoading, isError, refetch } = useRawMaterial(id);
  const updateMutation = useUpdateRawMaterial(id);

  async function handleSubmit(data: RawMaterialFormValues) {
    await updateMutation.mutateAsync({
      name: data.name,
      code: data.code || undefined,
      category: data.category || undefined,
      unit: data.unit,
      hsnCode: data.hsnCode || undefined,
      defaultGstRate: data.defaultGstRate,
      supplierId: data.supplierId || undefined,
      unitPrice: data.unitPrice,
      minStockLevel: data.minStockLevel,
      maxStockLevel: data.maxStockLevel,
      description: data.description || undefined,
      specifications: data.specifications || undefined,
      storageConditions: data.storageConditions || undefined,
      shelfLife: data.shelfLife,
    });
    router.push(`/raw-materials/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !m) return (
    <ErrorState
      description="Could not load raw material."
      retry={refetch}
      action={{ label: "Back", onClick: () => router.push("/raw-materials") }}
    />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Material"
        description={`Editing ${m.name} (${m.code})`}
        breadcrumb={[
          { label: "Raw Materials", href: "/raw-materials" },
          { label: m.name, href: `/raw-materials/${id}` },
          { label: "Edit" },
        ]}
      />
      <RawMaterialForm
        mode="edit"
        defaultValues={m}
        onSubmit={handleSubmit}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
