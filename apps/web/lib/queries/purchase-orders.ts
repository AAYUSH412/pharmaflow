"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { PurchaseOrder, POListParams, POStatus } from "@/types/purchase-order";

export function usePurchaseOrders(params: POListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["purchase-orders", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<PurchaseOrder>>("/purchase-orders", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function usePurchaseOrder(id: string) {
  return useQuery({
    queryKey: ["purchase-orders", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useNextPONumber() {
  return useQuery({
    queryKey: ["purchase-orders", "next-number"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ poNumber: string }>>("/purchase-orders/next-po-number");
      return res.data.data?.poNumber ?? null;
    },
    staleTime: 0,
  });
}

type POItemPayload = {
  rawMaterialId?: string;
  productName: string;
  hsnCode?: string;
  spec?: string;
  make?: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstRate?: number;
};

type POPayload = {
  supplierId: string;
  expectedDate?: string;
  discount?: number;
  shippingCost?: number;
  placeOfSupply?: string;
  notes?: string;
  isReverseCharge?: boolean;
  transportName?: string;
  transportMode?: string;
  transportVehicleNo?: string;
  eWayBillNo?: string;
  items: POItemPayload[];
};

export function useCreatePurchaseOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: POPayload) => {
      const res = await api.post<ApiResponse<PurchaseOrder>>("/purchase-orders", payload);
      return res.data.data;
    },
    onSuccess: (po) => {
      queryClient.setQueryData(["purchase-orders", "list", {}], (old: ApiListResponse<PurchaseOrder> | undefined) => {
        if (!old) return old;
        return { ...old, data: [po!, ...(old.data ?? [])] };
      });
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", "list"] });
      showToast.success(`Purchase Order ${po!.poNumber} created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdatePurchaseOrder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Omit<POPayload, "items">>) => {
      const res = await api.put<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}`, payload);
      return res.data.data;
    },
    onSuccess: (po) => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", "list"] });
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", "detail", id] });
      showToast.success(`${po!.poNumber} updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeletePurchaseOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/purchase-orders/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      showToast.success("Purchase Order deleted.");
    },
    onError: showToast.apiError,
  });
}

export function useUpdatePOStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (status: POStatus) => {
      const res = await api.put<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}/status`, { status });
      return res.data.data;
    },
    onMutate: async (status) => {
      await queryClient.cancelQueries({ queryKey: ["purchase-orders", "detail", id] });
      const prev = queryClient.getQueryData<PurchaseOrder>(["purchase-orders", "detail", id]);
      if (prev) {
        queryClient.setQueryData<PurchaseOrder>(["purchase-orders", "detail", id], {
          ...prev,
          status,
        });
      }
      queryClient.setQueriesData<ApiListResponse<PurchaseOrder>>(
        { queryKey: ["purchase-orders", "list"] },
        (old) =>
          old
            ? { ...old, data: old.data.map((po) => (po.id === id ? { ...po, status } : po)) }
            : old,
      );
      return { prev };
    },
    onError: (err, _status, context) => {
      if (context?.prev) {
        queryClient.setQueryData(["purchase-orders", "detail", id], context.prev);
      }
      showToast.apiError(err);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", "list"] });
    },
  });
}

export function useReceivePO(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (items: Array<{ itemId: string; receivedQty: number }>) => {
      const res = await api.post<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}/receive`, { items });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", "list"] });
      queryClient.invalidateQueries({ queryKey: ["raw-materials"] });
      showToast.success("Goods received. Stock updated.");
    },
    onError: showToast.apiError,
  });
}
