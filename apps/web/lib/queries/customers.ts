"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { Customer, CustomerListParams, OutstandingData } from "@/types/customer";

// ─── List ─────────────────────────────────────────────────────────────────────
export function useCustomers(params: CustomerListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );

  return useQuery({
    queryKey: ["customers", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Customer>>("/customers", {
        params: cleanParams,
      });
      return res.data;
    },
  });
}

// ─── Detail ───────────────────────────────────────────────────────────────────
export function useCustomer(id: string) {
  return useQuery({
    queryKey: ["customers", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Customer>>(`/customers/${id}`);
      return res.data.data;
    },
    enabled: !!id,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────
export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Customer>) => {
      const res = await api.post<ApiResponse<Customer>>("/customers", payload);
      return res.data.data;
    },
    onSuccess: (customer) => {
      queryClient.setQueryData(["customers", "list", {}], (old: ApiListResponse<Customer> | undefined) => {
        if (!old) return old;
        return { ...old, data: [customer!, ...(old.data ?? [])] };
      });
      queryClient.invalidateQueries({ queryKey: ["customers", "list"] });
      showToast.success(`Customer "${customer.name}" created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateCustomer(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Customer>) => {
      const res = await api.put<ApiResponse<Customer>>(`/customers/${id}`, payload);
      return res.data.data;
    },
    onSuccess: (customer) => {
      queryClient.invalidateQueries({ queryKey: ["customers", "list"] });
      queryClient.invalidateQueries({ queryKey: ["customers", "detail", id] });
      showToast.success(`Customer "${customer.name}" updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/customers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      showToast.success("Customer deactivated.");
    },
    onError: showToast.apiError,
  });
}

export function useActivateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.put(`/customers/${id}/activate`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      showToast.success("Customer activated.");
    },
    onError: showToast.apiError,
  });
}

export function usePermanentDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/customers/${id}/permanent`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      showToast.success("Customer permanently deleted.");
    },
    onError: showToast.apiError,
  });
}

// ─── Sub-resources ────────────────────────────────────────────────────────────
export function useCustomerInquiries(customerId: string) {
  return useQuery({
    queryKey: ["customers", "detail", customerId, "inquiries"],
    queryFn: async () => {
      const res = await api.get(`/customers/${customerId}/inquiries`);
      return res.data;
    },
    enabled: !!customerId,
  });
}

export function useCustomerInvoices(customerId: string) {
  return useQuery({
    queryKey: ["customers", "detail", customerId, "invoices"],
    queryFn: async () => {
      const res = await api.get(`/customers/${customerId}/invoices`);
      return res.data;
    },
    enabled: !!customerId,
  });
}

export function useCustomerOutstanding(customerId: string) {
  return useQuery({
    queryKey: ["customers", "detail", customerId, "outstanding"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<OutstandingData>>(
        `/customers/${customerId}/outstanding`,
      );
      return res.data.data;
    },
    enabled: !!customerId,
    staleTime: 0,
  });
}
