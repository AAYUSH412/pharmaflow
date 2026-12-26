"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useSupplier, useUpdateSupplier } from "@/lib/queries/suppliers";
import { SupplierForm } from "../../_components/SupplierForm";
import type { SupplierFormValues } from "@/schemas/supplier";

export default function EditSupplierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: supplier, isLoading, isError, refetch } = useSupplier(id);
  const updateMutation = useUpdateSupplier(id);

  async function handleSubmit(data: SupplierFormValues) {
    await updateMutation.mutateAsync(data);
    router.push(`/suppliers/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !supplier) {
    return (
      <ErrorState
        description="Could not load supplier details."
        retry={refetch}
        action={{ label: "Back to suppliers", onClick: () => router.push("/suppliers") }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Supplier"
        description={`Editing ${supplier.name}`}
        breadcrumb={[
          { label: "Suppliers", href: "/suppliers" },
          { label: supplier.name, href: `/suppliers/${id}` },
          { label: "Edit" },
        ]}
      />

      <SupplierForm
        mode="edit"
        defaultValues={supplier}
        onSubmit={handleSubmit}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
