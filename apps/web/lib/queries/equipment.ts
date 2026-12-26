"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type {
  Equipment,
  EquipmentListParams,
  EquipmentPayload,
  EquipmentStatus,
  BatchHistoryItem,
} from "@/types/equipment";

export function useEquipmentList(params: EquipmentListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["equipment", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Equipment>>("/equipment", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000, // F1: equipment list is stable; no need to refetch on every focus
  });
}

export function useEquipmentItem(id: string) {
  return useQuery({
    queryKey: ["equipment", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Equipment>>(`/equipment/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useEquipmentBatches(id: string, page = 1) {
  return useQuery({
    queryKey: ["equipment", "detail", id, "batches", page],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<BatchHistoryItem>>(`/equipment/${id}/batches`, {
        params: { page, limit: 20 },
      });
      return res.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

// F2: Use EquipmentPayload instead of Partial<Equipment> to avoid leaking server-only fields
export function useCreateEquipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: EquipmentPayload) => {
      const res = await api.post<ApiResponse<Equipment>>("/equipment", payload);
      return res.data.data!;
    },
    onSuccess: (eq) => {
      queryClient.invalidateQueries({ queryKey: ["equipment", "list"] });
      showToast.success(`Equipment "${eq.name}" created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateEquipment(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<EquipmentPayload>) => {
      const res = await api.put<ApiResponse<Equipment>>(`/equipment/${id}`, payload);
      return res.data.data!;
    },
    onSuccess: (eq) => {
      queryClient.invalidateQueries({ queryKey: ["equipment", "list"] });
      queryClient.invalidateQueries({ queryKey: ["equipment", "detail", id] });
      showToast.success(`Equipment "${eq.name}" updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateEquipmentStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (status: EquipmentStatus) => {
      const res = await api.patch<ApiResponse<Equipment>>(`/equipment/${id}/status`, { status });
      return res.data.data!;
    },
    onMutate: async (status) => {
      await queryClient.cancelQueries({ queryKey: ["equipment", "detail", id] });
      const prev = queryClient.getQueryData<Equipment>(["equipment", "detail", id]);
      if (prev) {
        queryClient.setQueryData<Equipment>(["equipment", "detail", id], { ...prev, status });
      }
      queryClient.setQueriesData<ApiListResponse<Equipment>>(
        { queryKey: ["equipment", "list"] },
        (old) =>
          old
            ? { ...old, data: old.data.map((e) => (e.id === id ? { ...e, status } : e)) }
            : old,
      );
      return { prev };
    },
    onError: (err, _status, context) => {
      if (context?.prev) {
        queryClient.setQueryData(["equipment", "detail", id], context.prev);
      }
      showToast.apiError(err);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["equipment", "list"] });
    },
  });
}

export function useDeleteEquipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/equipment/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      showToast.success("Equipment deleted.");
    },
    onError: showToast.apiError,
  });
}
