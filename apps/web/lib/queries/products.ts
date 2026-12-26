"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { Product, ProductListParams } from "@/types/product";

export function useProductBrands() {
  return useQuery({
    queryKey: ["products", "brands"],
    queryFn: async () => {
      const res = await api.get<{ success: boolean; data: string[] }>("/products/brands");
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });
}

export function useProducts(params: ProductListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["products", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Product>>("/products", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ["products", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Product>>(`/products/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Product>) => {
      const res = await api.post<ApiResponse<Product>>("/products", payload);
      return res.data.data;
    },
    onSuccess: (product) => {
      queryClient.setQueryData(["products", "list", {}], (old: ApiListResponse<Product> | undefined) => {
        if (!old) return old;
        return { ...old, data: [product!, ...(old.data ?? [])] };
      });
      queryClient.invalidateQueries({ queryKey: ["products", "list"] });
      showToast.success(`Product "${product.name}" created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateProduct(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Product>) => {
      const res = await api.put<ApiResponse<Product>>(`/products/${id}`, payload);
      return res.data.data;
    },
    onSuccess: (product) => {
      queryClient.invalidateQueries({ queryKey: ["products", "list"] });
      queryClient.invalidateQueries({ queryKey: ["products", "detail", id] });
      showToast.success(`Product "${product.name}" updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/products/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      showToast.success("Product deactivated.");
    },
    onError: showToast.apiError,
  });
}

export function useActivateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.put(`/products/${id}/activate`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      showToast.success("Product activated.");
    },
    onError: showToast.apiError,
  });
}

export function usePermanentDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/products/${id}/permanent`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      showToast.success("Product permanently deleted.");
    },
    onError: showToast.apiError,
  });
}
