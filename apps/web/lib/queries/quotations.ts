"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { Quotation, QuotationListParams, QuotationStatus } from "@/types/quotation";

export function useQuotations(params: QuotationListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["quotations", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Quotation>>("/quotations", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useQuotation(id: string) {
  return useQuery({
    queryKey: ["quotations", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Quotation>>(`/quotations/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useNextQuotationNumber() {
  return useQuery({
    queryKey: ["quotations", "next-number"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ quotationNumber: string }>>("/quotations/next-quotation-number");
      return res.data.data?.quotationNumber;
    },
    staleTime: 0,
  });
}

export function useCreateQuotation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      customerId: string;
      inquiryId?: string;
      validUntil: string;
      discount?: number;
      shippingCost?: number;
      placeOfSupply?: string;
      notes?: string;
      items: Array<{
        productName: string;
        quantity: number;
        unit: string;
        spec?: string;
        unitPrice: number;
        gstRate: number;
        hsnCode?: string;
        make?: string;
        notes?: string;
      }>;
    }) => {
      const res = await api.post<ApiResponse<Quotation>>("/quotations", payload);
      return res.data.data;
    },
    onSuccess: (q) => {
      queryClient.setQueryData(["quotations", "list", {}], (old: ApiListResponse<Quotation> | undefined) => {
        if (!old) return old;
        return { ...old, data: [q, ...(old.data ?? [])] };
      });
      queryClient.invalidateQueries({ queryKey: ["quotations", "list"] });
      showToast.success(`Quotation ${q.quotationNumber} created.`);
    },
    onError: showToast.apiError,
  });
}

type CreatePayload = {
  customerId: string;
  inquiryId?: string;
  validUntil: string;
  discount?: number;
  shippingCost?: number;
  placeOfSupply?: string;
  notes?: string;
  items: Array<{ productName: string; quantity: number; unit: string; spec?: string; unitPrice: number; gstRate: number; hsnCode?: string; make?: string; notes?: string }>;
};

export function useUpdateQuotation(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<CreatePayload>) => {
      const res = await api.put<ApiResponse<Quotation>>(`/quotations/${id}`, payload);
      return res.data.data;
    },
    onSuccess: (q) => {
      queryClient.invalidateQueries({ queryKey: ["quotations", "list"] });
      queryClient.invalidateQueries({ queryKey: ["quotations", "detail", id] });
      showToast.success(`Quotation ${q.quotationNumber} updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateQuotationStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (status: QuotationStatus) => {
      const res = await api.patch<ApiResponse<Quotation>>(`/quotations/${id}/status`, { status });
      return res.data.data;
    },
    onMutate: async (status) => {
      await queryClient.cancelQueries({ queryKey: ["quotations", "detail", id] });
      const prev = queryClient.getQueryData<Quotation>(["quotations", "detail", id]);
      if (prev) {
        queryClient.setQueryData<Quotation>(["quotations", "detail", id], {
          ...prev,
          status,
        });
      }
      queryClient.setQueriesData<ApiListResponse<Quotation>>(
        { queryKey: ["quotations", "list"] },
        (old) =>
          old
            ? { ...old, data: old.data.map((q) => (q.id === id ? { ...q, status } : q)) }
            : old,
      );
      return { prev };
    },
    onError: (err, _status, context) => {
      if (context?.prev) {
        queryClient.setQueryData(["quotations", "detail", id], context.prev);
      }
      showToast.apiError(err);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["quotations", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["quotations", "list"] });
    },
  });
}

export function useDeleteQuotation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/quotations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quotations"] });
      showToast.success("Quotation deleted.");
    },
    onError: showToast.apiError,
  });
}

export function useGenerateQuotationPDF(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiResponse<{ pdfUrl: string }>>(`/quotations/${id}/generate-pdf`);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quotations", "detail", id] });
    },
    onError: showToast.apiError,
  });
}

export function useQuotationPDFUrl(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ["quotations", "pdf-url", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ url: string }>>(`/quotations/${id}/pdf-url`);
      return res.data.data?.url ?? null;
    },
    enabled: !!id && enabled,
    staleTime: 600 * 60 * 1000, // 10 hr (SAS URLs expire in 12 hr)
  });
}
