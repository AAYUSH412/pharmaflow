"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { Inquiry, InquiryListParams, InquiryStatus } from "@/types/inquiry";

// ─── List ─────────────────────────────────────────────────────────────────────
export function useInquiries(params: InquiryListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["inquiries", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Inquiry>>("/inquiries", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

// ─── Detail ───────────────────────────────────────────────────────────────────
export function useInquiry(id: string) {
  return useQuery({
    queryKey: ["inquiries", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Inquiry>>(`/inquiries/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

// ─── Create ───────────────────────────────────────────────────────────────────
export function useCreateInquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      customerId: string;
      subject: string;
      description?: string;
      status?: string;
      priority?: string;
      source?: string;
      expectedDate?: string;
      items?: Array<{ productName: string; quantity: number; unit: string; estimatedPrice?: number | null; remarks?: string }>;
    }) => {
      const res = await api.post<ApiResponse<Inquiry>>("/inquiries", payload);
      return res.data.data;
    },
    onSuccess: (inq) => {
      queryClient.invalidateQueries({ queryKey: ["inquiries", "list"] });
      showToast.success(`Inquiry ${inq.inquiryNumber} created.`);
    },
    onError: showToast.apiError,
  });
}

// ─── Update ───────────────────────────────────────────────────────────────────
export function useUpdateInquiry(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Pick<Inquiry, "subject" | "description" | "status" | "priority" | "source" | "expectedDate">>) => {
      const res = await api.put<ApiResponse<Inquiry>>(`/inquiries/${id}`, payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inquiries", "list"] });
      queryClient.invalidateQueries({ queryKey: ["inquiries", "detail", id] });
      showToast.success("Inquiry updated.");
    },
    onError: showToast.apiError,
  });
}

// ─── Delete ───────────────────────────────────────────────────────────────────
export function useDeleteInquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/inquiries/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inquiries"] });
      showToast.success("Inquiry deleted.");
    },
    onError: showToast.apiError,
  });
}

// ─── Follow-up mutations ──────────────────────────────────────────────────────
export function useCreateFollowUp(inquiryId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      date?: string;
      type?: string;
      notes?: string;
      completed?: boolean;
    }) => {
      const res = await api.post(`/inquiries/${inquiryId}/follow-ups`, payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inquiries", "detail", inquiryId] });
      showToast.success("Follow-up added.");
    },
    onError: showToast.apiError,
  });
}

export function useUpdateFollowUp(followUpId: string, inquiryId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { notes?: string; completed?: boolean; type?: string }) => {
      const res = await api.put(`/inquiries/follow-ups/${followUpId}`, payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inquiries", "detail", inquiryId] });
    },
    onError: showToast.apiError,
  });
}

export function useDeleteFollowUp(followUpId: string, inquiryId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.delete(`/inquiries/follow-ups/${followUpId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inquiries", "detail", inquiryId] });
      showToast.success("Follow-up removed.");
    },
    onError: showToast.apiError,
  });
}

// ─── Status update ────────────────────────────────────────────────────────────
export function useUpdateInquiryStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      status: InquiryStatus;
      notes?: string;
      followUpDate?: string;
      followUpType?: string;
    }) => {
      const res = await api.put<ApiResponse<Inquiry>>(`/inquiries/${id}/status`, payload);
      return res.data.data;
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["inquiries", "detail", id] });
      const prev = queryClient.getQueryData<Inquiry>(["inquiries", "detail", id]);
      if (prev) {
        queryClient.setQueryData<Inquiry>(["inquiries", "detail", id], {
          ...prev,
          status: payload.status,
        });
      }
      queryClient.setQueriesData<ApiListResponse<Inquiry>>(
        { queryKey: ["inquiries", "list"] },
        (old) =>
          old
            ? { ...old, data: old.data.map((i) => (i.id === id ? { ...i, status: payload.status } : i)) }
            : old,
      );
      return { prev };
    },
    onError: (err, _payload, context) => {
      if (context?.prev) {
        queryClient.setQueryData<Inquiry>(["inquiries", "detail", id], context.prev);
      }
      showToast.apiError(err);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["inquiries", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["inquiries", "list"] });
    },
  });
}
