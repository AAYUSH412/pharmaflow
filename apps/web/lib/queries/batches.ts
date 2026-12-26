"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { BatchRecord, BatchListParams, BatchStatus, QCStatus } from "@/types/batch";

export function useBatches(params: BatchListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["batches", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<BatchRecord>>("/batches", { params: cleanParams });
      return res.data;
    },
  });
}

export function useBatch(id: string) {
  return useQuery({
    queryKey: ["batches", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<BatchRecord>>(`/batches/${id}`);
      return res.data.data;
    },
    enabled: !!id,
  });
}

export function useNextBatchNumber() {
  return useQuery({
    queryKey: ["batches", "next-number"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ batchNumber: string }>>("/batches/next-number");
      return res.data.data?.batchNumber ?? null;
    },
    staleTime: 0,
  });
}

export function useCreateBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      formulationId: string;
      plannedQty: number;
      equipmentId?: string;
      notes?: string;
    }) => {
      const res = await api.post<ApiResponse<BatchRecord>>("/batches", payload);
      return res.data.data!;
    },
    onSuccess: (b) => {
      queryClient.invalidateQueries({ queryKey: ["batches", "list"] });
      showToast.success(`Batch ${b.batchNumber} created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateBatch(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      plannedQty?: number;
      actualQty?: number;
      startDate?: string;
      endDate?: string;
      notes?: string;
      equipmentId?: string;
    }) => {
      const res = await api.put<ApiResponse<BatchRecord>>(`/batches/${id}`, payload);
      return res.data.data!;
    },
    onSuccess: (b) => {
      queryClient.invalidateQueries({ queryKey: ["batches", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["batches", "list"] });
      showToast.success(`${b.batchNumber} updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateBatchStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (status: BatchStatus) => {
      const res = await api.patch<ApiResponse<BatchRecord>>(`/batches/${id}/status`, { status });
      return res.data.data!;
    },
    onMutate: async (status) => {
      await queryClient.cancelQueries({ queryKey: ["batches", "detail", id] });
      const prev = queryClient.getQueryData<ApiResponse<BatchRecord>>(["batches", "detail", id]);
      if (prev) {
        queryClient.setQueryData<ApiResponse<BatchRecord>>(["batches", "detail", id], {
          ...prev,
          data: { ...prev.data, status },
        });
      }
      queryClient.setQueriesData<ApiListResponse<BatchRecord>>(
        { queryKey: ["batches", "list"] },
        (old) =>
          old
            ? { ...old, data: old.data.map((b) => (b.id === id ? { ...b, status } : b)) }
            : old,
      );
      return { prev };
    },
    onError: (err, _status, context) => {
      if (context?.prev) {
        queryClient.setQueryData(["batches", "detail", id], context.prev);
      }
      showToast.apiError(err);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["batches", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["batches", "list"] });
    },
  });
}

export function useUpdateQCStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      qcStatus: QCStatus;
      qcNotes?: string;
      approvedBy?: string;
    }) => {
      const res = await api.patch<ApiResponse<BatchRecord>>(`/batches/${id}/qc-status`, payload);
      return res.data.data!;
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["batches", "detail", id] });
      const prev = queryClient.getQueryData<ApiResponse<BatchRecord>>(["batches", "detail", id]);
      if (prev) {
        queryClient.setQueryData<ApiResponse<BatchRecord>>(["batches", "detail", id], {
          ...prev,
          data: { ...prev.data, qcStatus: payload.qcStatus, qcNotes: payload.qcNotes ?? null },
        });
      }
      queryClient.setQueriesData<ApiListResponse<BatchRecord>>(
        { queryKey: ["batches", "list"] },
        (old) =>
          old
            ? {
                ...old,
                data: old.data.map((b) =>
                  b.id === id ? { ...b, qcStatus: payload.qcStatus, qcNotes: payload.qcNotes ?? null } : b,
                ),
              }
            : old,
      );
      return { prev };
    },
    onError: (err, _payload, context) => {
      if (context?.prev) {
        queryClient.setQueryData(["batches", "detail", id], context.prev);
      }
      showToast.apiError(err);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["batches", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["batches", "list"] });
    },
  });
}

export function useCompleteBatch(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiResponse<BatchRecord>>(`/batches/${id}/complete`);
      return res.data.data!;
    },
    onSuccess: (b) => {
      queryClient.invalidateQueries({ queryKey: ["batches", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["batches", "list"] });
      queryClient.invalidateQueries({ queryKey: ["raw-materials"] });
      showToast.success(`Batch ${b.batchNumber} completed. Stock deducted.`);
    },
    onError: showToast.apiError,
  });
}
