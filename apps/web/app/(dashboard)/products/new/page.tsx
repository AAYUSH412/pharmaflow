"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { useCreateProduct } from "@/lib/queries/products";
import { ProductForm } from "../_components/ProductForm";
import type { ProductFormValues } from "@/schemas/product";

export default function NewProductPage() {
  const router = useRouter();
  const createMutation = useCreateProduct();
  const [isRedirecting, setIsRedirecting] = useState(false);

  async function handleSubmit(data: ProductFormValues) {
    // Send null for empty optional fields so backend handles auto-generation
    const payload = {
      ...data,
      code: data.code || undefined,
      formulationId: data.formulationId || undefined,
      customerId: data.customerId || undefined,
      msdsUrl: data.msdsUrl || undefined,
    } as unknown as import("@/types/product").Product;
    const product = await createMutation.mutateAsync(payload);
    setIsRedirecting(true);
    router.push(`/products/${product.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Product"
        description="Add a new product to your catalog."
        breadcrumb={[{ label: "Products", href: "/products" }, { label: "New Product" }]}
      />
      <ProductForm mode="create" onSubmit={handleSubmit} isSubmitting={createMutation.isPending || isRedirecting} />
    </div>
  );
}
