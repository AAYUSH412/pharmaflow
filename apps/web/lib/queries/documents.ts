"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { DocumentRecord, DocumentListParams } from "@/types/document";

interface ExpiringDocumentsResponse {
  success: boolean;
  data: (DocumentRecord & { daysUntilExpiry: number; isExpired: boolean })[];
  meta: { count: number; thresholdDays: number };
}

export function useDocuments(params: DocumentListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["documents", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<DocumentRecord>>("/documents", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: ["documents", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<DocumentRecord>>(`/documents/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 0, // SAS URLs expire — always re-fetch
  });
}

export function useExpiringDocuments(days = 30) {
  return useQuery({
    queryKey: ["documents", "expiring", days],
    queryFn: async () => {
      const res = await api.get<ExpiringDocumentsResponse>("/documents/expiring", {
        params: { days },
      });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await api.post<ApiResponse<DocumentRecord>>("/documents/upload", formData);
      return res.data.data!;
    },
    onSuccess: (doc) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      showToast.success(`${doc.name} uploaded.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateDocument(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      name?: string;
      type?: string;
      category?: string;
      description?: string;
      tags?: string[];
      expiresAt?: string | null;
    }) => {
      const res = await api.put<ApiResponse<DocumentRecord>>(`/documents/${id}`, payload);
      return res.data.data!;
    },
    onSuccess: (doc) => {
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] });
      queryClient.invalidateQueries({ queryKey: ["documents", "detail", id] });
      showToast.success(`${doc.name} updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/documents/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      showToast.success("Document deleted.");
    },
    onError: showToast.apiError,
  });
}
