"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { Formulation, FormulationIngredient, FormulationListParams } from "@/types/formulation";

export function useFormulations(params: FormulationListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["formulations", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Formulation>>("/formulations", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useFormulation(id: string) {
  return useQuery({
    queryKey: ["formulations", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Formulation>>(`/formulations/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

type HeaderPayload = {
  name: string;
  code?: string;
  category?: string;
  description?: string;
  totalWeight?: number;
  yieldPercentage?: number;
  minBatchSize?: number;
  maxBatchSize?: number;
  instructions?: string;
  qualityCriteria?: string;
};

type IngredientPayload = {
  rawMaterialId: string;
  quantity: number;
  unit: string;
  percentage?: number;
  notes?: string;
};

export function useCreateFormulation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: HeaderPayload) => {
      const res = await api.post<ApiResponse<Formulation>>("/formulations", payload);
      return res.data.data!;
    },
    onSuccess: (f) => {
      queryClient.invalidateQueries({ queryKey: ["formulations", "list"] });
      showToast.success(`Formulation ${f.code} created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateFormulation(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<HeaderPayload> & { status?: string }) => {
      const res = await api.put<ApiResponse<Formulation>>(`/formulations/${id}`, payload);
      return res.data.data!;
    },
    onSuccess: (f) => {
      queryClient.invalidateQueries({ queryKey: ["formulations", "list"] });
      queryClient.invalidateQueries({ queryKey: ["formulations", "detail", id] });
      showToast.success(`${f.name} updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeleteFormulation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/formulations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulations"] });
      showToast.success("Formulation deactivated.");
    },
    onError: showToast.apiError,
  });
}

export function useAddIngredient(formulationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: IngredientPayload) => {
      const res = await api.post<ApiResponse<FormulationIngredient>>(
        `/formulations/${formulationId}/ingredients`,
        payload,
      );
      return res.data.data!;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulations", "detail", formulationId] });
    },
    onError: showToast.apiError,
  });
}

export function useUpdateIngredient(formulationId: string, ingredientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<IngredientPayload>) => {
      const res = await api.put<ApiResponse<FormulationIngredient>>(
        `/formulations/${formulationId}/ingredients/${ingredientId}`,
        payload,
      );
      return res.data.data!;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulations", "detail", formulationId] });
    },
    onError: showToast.apiError,
  });
}

export function useDeleteIngredient(formulationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ingredientId: string) => {
      await api.delete(`/formulations/${formulationId}/ingredients/${ingredientId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formulations", "detail", formulationId] });
    },
    onError: showToast.apiError,
  });
}

export interface StockCheckIngredient {
  rawMaterialId: string;
  rawMaterialName: string;
  requiredQuantity: number;
  availableQuantity: number;
  unit: string;
  percentage: number | null;
  canUse: boolean;
  maxProducible: number;
}

export interface StockCheckResult {
  formulationId: string;
  formulationName: string;
  targetBatchSize: number | null;
  canProduce: boolean;
  maxProducible: number;
  missingIngredients: Array<{
    rawMaterialId: string;
    rawMaterialName: string;
    requiredQuantity: number;
    availableQuantity: number;
    shortage: number;
    maxProducible: number;
    unit: string;
  }>;
  ingredients: StockCheckIngredient[];
}

export function useFormulationStockCheck(id: string, targetBatchSize?: number, enabled = true) {
  return useQuery({
    queryKey: ["formulations", "stock-check", id, targetBatchSize],
    queryFn: async () => {
      const res = await api.get<ApiResponse<StockCheckResult>>(`/formulations/${id}/stock-check`, {
        params: targetBatchSize != null ? { targetBatchSize } : undefined,
      });
      return res.data.data;
    },
    enabled: !!id && enabled,
    staleTime: 0,
  });
}

// Clone: GET source → POST new header → POST each ingredient
export function useCloneFormulation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sourceId: string) => {
      // 1. Get source formulation with ingredients
      const srcRes = await api.get<ApiResponse<Formulation>>(`/formulations/${sourceId}`);
      const src = srcRes.data.data!;

      // 2. Create new formulation (code auto-generated)
      const newRes = await api.post<ApiResponse<Formulation>>("/formulations", {
        name: `${src.name} (Copy)`,
        category: src.category || undefined,
        description: src.description || undefined,
        totalWeight: src.totalWeight || undefined,
        yieldPercentage: src.yieldPercentage || undefined,
        minBatchSize: src.minBatchSize || undefined,
        maxBatchSize: src.maxBatchSize || undefined,
        instructions: src.instructions || undefined,
        qualityCriteria: src.qualityCriteria || undefined,
      });
      const newForm = newRes.data.data!;

      // 3. Copy all ingredients
      const ingredients = src.ingredients ?? [];
      await Promise.all(
        ingredients.map((ing) =>
          api.post(`/formulations/${newForm.id}/ingredients`, {
            rawMaterialId: ing.rawMaterialId,
            quantity: ing.quantity,
            unit: ing.unit,
            percentage: ing.percentage || undefined,
            notes: ing.notes || undefined,
          }),
        ),
      );

      return newForm;
    },
    onSuccess: (f) => {
      queryClient.invalidateQueries({ queryKey: ["formulations", "list"] });
      showToast.success(`Cloned as ${f.code} — ${f.name}`);
    },
    onError: showToast.apiError,
  });
}
