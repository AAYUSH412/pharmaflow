"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { RawMaterial, RawMaterialDetail, StockMovement, RawMaterialListParams } from "@/types/raw-material";

export function useRawMaterials(params: RawMaterialListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["raw-materials", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<RawMaterial>>("/raw-materials", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useRawMaterial(id: string) {
  return useQuery({
    queryKey: ["raw-materials", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<RawMaterialDetail>>(`/raw-materials/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useStockLedger(id: string) {
  return useQuery({
    queryKey: ["raw-materials", "ledger", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<StockMovement[]>>(`/raw-materials/${id}/ledger`);
      return res.data.data ?? [];
    },
    enabled: !!id,
    staleTime: 0,
  });
}

export function useLowStockMaterials() {
  return useQuery({
    queryKey: ["raw-materials", "low-stock"],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<RawMaterial>>("/raw-materials/low-stock");
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useNextMaterialCode() {
  return useQuery({
    queryKey: ["raw-materials", "next-code"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ code: string }>>("/raw-materials/next-code");
      return res.data.data?.code ?? null;
    },
    staleTime: 0,
  });
}

type MaterialPayload = {
  name: string;
  code?: string;
  unit: string;
  category?: string;
  hsnCode?: string;
  defaultGstRate?: number;
  supplierId?: string;
  unitPrice?: number;
  currentStock?: number;
  minStockLevel?: number;
  maxStockLevel?: number;
  description?: string;
  specifications?: string;
  storageConditions?: string;
  shelfLife?: number;
  notes?: string;
};

export function useCreateRawMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: MaterialPayload) => {
      const res = await api.post<ApiResponse<RawMaterial>>("/raw-materials", payload);
      return res.data.data;
    },
    onSuccess: (m) => {
      queryClient.setQueryData(["raw-materials", "list", {}], (old: ApiListResponse<RawMaterial> | undefined) => {
        if (!old) return old;
        return { ...old, data: [m!, ...(old.data ?? [])] };
      });
      queryClient.invalidateQueries({ queryKey: ["raw-materials", "list"] });
      showToast.success(`Raw material ${m!.name} created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateRawMaterial(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<MaterialPayload>) => {
      const res = await api.put<ApiResponse<RawMaterial>>(`/raw-materials/${id}`, payload);
      return res.data.data;
    },
    onSuccess: (m) => {
      queryClient.invalidateQueries({ queryKey: ["raw-materials", "list"] });
      queryClient.invalidateQueries({ queryKey: ["raw-materials", "detail", id] });
      showToast.success(`${m!.name} updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeleteRawMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/raw-materials/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["raw-materials"] });
      showToast.success("Raw material deactivated.");
    },
    onError: showToast.apiError,
  });
}

export function useActivateRawMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.put(`/raw-materials/${id}/activate`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["raw-materials"] });
      showToast.success("Raw material activated.");
    },
    onError: showToast.apiError,
  });
}

export function usePermanentDeleteRawMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/raw-materials/${id}/permanent`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["raw-materials"] });
      showToast.success("Raw material permanently deleted.");
    },
    onError: showToast.apiError,
  });
}

export function useAdjustStock(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      quantity: number;
      type: string;
      unit: string;
      reference?: string;
      notes?: string;
    }) => {
      const res = await api.post<ApiResponse<RawMaterial>>(`/raw-materials/${id}/adjust-stock`, payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["raw-materials", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["raw-materials", "ledger", id] });
      queryClient.invalidateQueries({ queryKey: ["raw-materials", "list"] });
      queryClient.invalidateQueries({ queryKey: ["raw-materials", "low-stock"] });
      showToast.success("Stock adjusted successfully.");
    },
    onError: showToast.apiError,
  });
}
