"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useFormulation, useUpdateFormulation } from "@/lib/queries/formulations";
import { api } from "@/lib/axios";
import { FormulationForm } from "../../_components/FormulationForm";
import type { FormulationFormValues } from "@/schemas/formulation";

export default function EditFormulationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: f, isLoading, isError, refetch } = useFormulation(id);
  const updateMutation = useUpdateFormulation(id);

  async function handleSubmit(data: FormulationFormValues) {
    // 1. Update formulation header
    await updateMutation.mutateAsync({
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

    // 2. Remove all existing ingredients
    const existingIngredients = f?.ingredients ?? [];
    await Promise.all(
      existingIngredients.map((ing) =>
        api.delete(`/formulations/${id}/ingredients/${ing.id}`),
      ),
    );

    // 3. Add new ingredients from form
    await Promise.all(
      data.ingredients
        .filter((i) => i.rawMaterialId)
        .map((ing) =>
          api.post(`/formulations/${id}/ingredients`, {
            rawMaterialId: ing.rawMaterialId,
            quantity: ing.quantity,
            unit: ing.unit,
            percentage: ing.percentage || undefined,
            notes: ing.notes || undefined,
          }),
        ),
    );

    // 4. Invalidate caches so detail page shows fresh data immediately
    queryClient.invalidateQueries({ queryKey: ["formulations", "detail", id] });
    queryClient.invalidateQueries({ queryKey: ["formulations", "list"] });

    router.push(`/formulations/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !f) return (
    <ErrorState
      description="Could not load formulation."
      retry={refetch}
      action={{ label: "Back", onClick: () => router.push("/formulations") }}
    />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Formulation"
        description={`Editing ${f.name} (${f.code})`}
        breadcrumb={[
          { label: "Formulations", href: "/formulations" },
          { label: f.name, href: `/formulations/${id}` },
          { label: "Edit" },
        ]}
      />
      <FormulationForm
        mode="edit"
        defaultValues={f}
        onSubmit={handleSubmit}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
