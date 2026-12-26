"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useProduct, useUpdateProduct } from "@/lib/queries/products";
import { ProductForm } from "../../_components/ProductForm";
import type { ProductFormValues } from "@/schemas/product";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: product, isLoading, isError, refetch } = useProduct(id);
  const updateMutation = useUpdateProduct(id);

  async function handleSubmit(data: ProductFormValues) {
    const payload = {
      ...data,
      code: data.code || undefined,
      formulationId: data.formulationId || undefined,
      customerId: data.customerId || undefined,
      msdsUrl: data.msdsUrl || undefined,
    } as unknown as import("@/types/product").Product;
    await updateMutation.mutateAsync(payload);
    router.push(`/products/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !product) return (
    <ErrorState description="Could not load product." retry={refetch}
      action={{ label: "Back to products", onClick: () => router.push("/products") }} />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Product"
        description={`Editing ${product.name}`}
        breadcrumb={[
          { label: "Products", href: "/products" },
          { label: product.name, href: `/products/${id}` },
          { label: "Edit" },
        ]}
      />
      <ProductForm mode="edit" defaultValues={product} onSubmit={handleSubmit} isSubmitting={updateMutation.isPending} />
    </div>
  );
}
