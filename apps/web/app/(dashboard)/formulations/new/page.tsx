"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { useCreateFormulation, useAddIngredient } from "@/lib/queries/formulations";
import type { FormulationFormValues } from "@/schemas/formulation";
import { FormulationForm } from "../_components/FormulationForm";

export default function NewFormulationPage() {
  const router = useRouter();
  const createMutation = useCreateFormulation();
  const [isRedirecting, setIsRedirecting] = useState(false);

  async function handleSubmit(data: FormulationFormValues) {
    // Step 1: Create the formulation header
    const formulation = await createMutation.mutateAsync({
      name: data.name,
      code: data.code || undefined,
      category: data.category || undefined,
      description: data.description || undefined,
      totalWeight: data.totalWeight,
      yieldPercentage: data.yieldPercentage,
      minBatchSize: data.minBatchSize,
      maxBatchSize: data.maxBatchSize,
      instructions: data.instructions || undefined,
      qualityCriteria: data.qualityCriteria || undefined,
    });

    // Step 2: Add each ingredient via separate API calls
    const { api } = await import("@/lib/axios");
    await Promise.all(
      data.ingredients
        .filter((i) => i.rawMaterialId)
        .map((ing) =>
          api.post(`/formulations/${formulation.id}/ingredients`, {
            rawMaterialId: ing.rawMaterialId,
            quantity: ing.quantity,
            unit: ing.unit,
            percentage: ing.percentage || undefined,
            notes: ing.notes || undefined,
          }),
        ),
    );

    setIsRedirecting(true);
    router.push(`/formulations/${formulation.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Formulation"
        description="Define the ingredient composition for a product formulation."
        breadcrumb={[
          { label: "Formulations", href: "/formulations" },
          { label: "New Formulation" },
        ]}
      />
      <FormulationForm
        mode="create"
        onSubmit={handleSubmit}
        isSubmitting={createMutation.isPending || isRedirecting}
      />
    </div>
  );
}
