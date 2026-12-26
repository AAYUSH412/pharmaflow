"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { Supplier, SupplierListParams } from "@/types/supplier";

// ─── List ─────────────────────────────────────────────────────────────────────
export function useSuppliers(params: SupplierListParams = {}) {
  // Strip undefined/empty values so they don't pollute the query string
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );

  return useQuery({
    queryKey: ["suppliers", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Supplier>>("/suppliers", {
        params: cleanParams,
      });
      return res.data;
    },
    staleTime: 60_000,
  });
}

// ─── Detail ───────────────────────────────────────────────────────────────────
export function useSupplier(id: string) {
  return useQuery({
    queryKey: ["suppliers", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Supplier>>(`/suppliers/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────
export function useCreateSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Supplier>) => {
      const res = await api.post<ApiResponse<Supplier>>("/suppliers", payload);
      return res.data.data;
    },
    onSuccess: (supplier) => {
      queryClient.setQueryData(["suppliers", "list", {}], (old: ApiListResponse<Supplier> | undefined) => {
        if (!old) return old;
        return { ...old, data: [supplier!, ...(old.data ?? [])] };
      });
      queryClient.invalidateQueries({ queryKey: ["suppliers", "list"] });
      showToast.success(`Supplier "${supplier.name}" created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateSupplier(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Supplier>) => {
      const res = await api.put<ApiResponse<Supplier>>(`/suppliers/${id}`, payload);
      return res.data.data;
    },
    onSuccess: (supplier) => {
      queryClient.invalidateQueries({ queryKey: ["suppliers", "list"] });
      queryClient.invalidateQueries({ queryKey: ["suppliers", "detail", id] });
      showToast.success(`Supplier "${supplier.name}" updated.`);
    },
    onError: showToast.apiError,
  });
}

// ─── Sub-resources ────────────────────────────────────────────────────────────
export function useSupplierPurchaseOrders(supplierId: string) {
  return useQuery({
    queryKey: ["suppliers", "detail", supplierId, "purchase-orders"],
    queryFn: async () => {
      const res = await api.get(`/suppliers/${supplierId}/purchase-orders`);
      return res.data;
    },
    enabled: !!supplierId,
    staleTime: 60_000,
  });
}

export function useSupplierDocuments(supplierId: string) {
  return useQuery({
    queryKey: ["suppliers", "detail", supplierId, "documents"],
    queryFn: async () => {
      const res = await api.get(`/suppliers/${supplierId}/documents`);
      return res.data;
    },
    enabled: !!supplierId,
    staleTime: 60_000,
  });
}

export function useSupplierRateHistory(supplierId: string) {
  return useQuery({
    queryKey: ["suppliers", "detail", supplierId, "rate-history"],
    queryFn: async () => {
      const res = await api.get(`/suppliers/${supplierId}/rate-history`);
      return res.data;
    },
    enabled: !!supplierId,
    staleTime: 60_000,
  });
}

export function useDeleteSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/suppliers/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      showToast.success("Supplier deactivated.");
    },
    onError: showToast.apiError,
  });
}

export function useActivateSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.put(`/suppliers/${id}/activate`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      showToast.success("Supplier activated.");
    },
    onError: showToast.apiError,
  });
}

export function usePermanentDeleteSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/suppliers/${id}/permanent`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      showToast.success("Supplier permanently deleted.");
    },
    onError: showToast.apiError,
  });
}
