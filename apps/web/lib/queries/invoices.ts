"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { Invoice, InvoiceListParams } from "@/types/invoice";

export function useInvoices(params: InvoiceListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["invoices", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Invoice>>("/invoices", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: ["invoices", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Invoice>>(`/invoices/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useNextInvoiceNumber() {
  return useQuery({
    queryKey: ["invoices", "next-number"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ invoiceNumber: string }>>("/invoices/next-invoice-number");
      return res.data.data?.invoiceNumber ?? null;
    },
    staleTime: 0,
  });
}

type InvoicePayload = {
  customerId: string;
  invoiceDate: string;
  dueDate?: string;
  discount?: number;
  shippingCost?: number;
  placeOfSupply?: string;
  shippingAddress?: string;
  notes?: string;
  reverseCharge?: boolean;
  eWayBillNo?: string;
  dispatchDate?: string;
  vehicleNo?: string;
  items: Array<{
    productName: string;
    productId?: string;
    hsnCode?: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    gstRate: number;
  }>;
};

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: InvoicePayload) => {
      const res = await api.post<ApiResponse<Invoice>>("/invoices", payload);
      return res.data.data;
    },
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ["invoices", "list"] });
      showToast.success(`Invoice ${inv!.invoiceNumber} created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateInvoice(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<InvoicePayload>) => {
      const res = await api.put<ApiResponse<Invoice>>(`/invoices/${id}`, payload);
      return res.data.data;
    },
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ["invoices", "list"] });
      queryClient.invalidateQueries({ queryKey: ["invoices", "detail", id] });
      showToast.success(`Invoice ${inv!.invoiceNumber} updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeleteInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/invoices/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      showToast.success("Invoice deleted.");
    },
    onError: showToast.apiError,
  });
}

export function useGenerateInvoicePDF(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiResponse<{ invoice: Invoice; blobName: string; url: string }>>(`/invoices/${id}/generate-pdf`);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["invoices", "list"] });
    },
    onError: showToast.apiError,
  });
}

