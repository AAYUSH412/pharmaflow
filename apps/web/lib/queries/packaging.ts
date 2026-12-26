"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { PackagingApproval, PackagingListParams, PackagingStatus } from "@/types/packaging";

export function usePackagingApprovals(params: PackagingListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["packaging", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<PackagingApproval>>("/packaging", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function usePackagingApproval(id: string) {
  return useQuery({
    queryKey: ["packaging", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<PackagingApproval>>(`/packaging/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useCreatePackaging() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { batchId: string; notes?: string }) => {
      const res = await api.post<ApiResponse<PackagingApproval>>("/packaging", payload);
      return res.data.data!;
    },
    onSuccess: (p) => {
      queryClient.invalidateQueries({ queryKey: ["packaging", "list"] });
      showToast.success(`Packaging record created for ${p.batch.batchNumber}.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeletePackaging() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/packaging/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packaging"] });
      showToast.success("Packaging record deleted.");
    },
    onError: showToast.apiError,
  });
}

export function useUpdatePackagingStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { status: PackagingStatus; notes?: string }) => {
      const res = await api.put<ApiResponse<PackagingApproval>>(`/packaging/${id}/status`, payload);
      return res.data.data!;
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["packaging", "detail", id] });
      const prev = queryClient.getQueryData<PackagingApproval>(["packaging", "detail", id]);
      if (prev) {
        queryClient.setQueryData<PackagingApproval>(["packaging", "detail", id], {
          ...prev,
          status: payload.status,
        });
      }
      queryClient.setQueriesData<ApiListResponse<PackagingApproval>>(
        { queryKey: ["packaging", "list"] },
        (old) =>
          old
            ? { ...old, data: old.data.map((p) => (p.id === id ? { ...p, status: payload.status } : p)) }
            : old,
      );
      return { prev };
    },
    onError: (err, _payload, context) => {
      if (context?.prev) {
        queryClient.setQueryData(["packaging", "detail", id], context.prev);
      }
      showToast.apiError(err);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["packaging", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["packaging", "list"] });
    },
  });
}

export function useUploadPackagingFile(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await api.post<ApiResponse<PackagingApproval>>(`/packaging/${id}/files`, formData);
      return res.data.data!;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packaging", "detail", id] });
      showToast.success("File uploaded successfully.");
    },
    onError: showToast.apiError,
  });
}

export function useDeletePackagingFile(packagingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (fileId: string) => {
      await api.delete(`/packaging/files/${fileId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packaging", "detail", packagingId] });
      showToast.success("File deleted.");
    },
    onError: showToast.apiError,
  });
}

export function useApprovePackaging(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { notes?: string; approvedBy?: string }) => {
      const res = await api.put<ApiResponse<PackagingApproval>>(`/packaging/${id}/approve`, payload);
      return res.data.data!;
    },
    onSuccess: (p) => {
      queryClient.invalidateQueries({ queryKey: ["packaging", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["packaging", "list"] });
      showToast.success(`Packaging for ${p.batch.batchNumber} finally approved.`);
    },
    onError: showToast.apiError,
  });
}
