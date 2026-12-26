"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type {
  Payment,
  PaymentListParams,
  CustomerPaymentSummary,
  SupplierPaymentSummary,
} from "@/types/payment";

export function usePayments(params: PaymentListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["payments", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<Payment>>("/payments", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function usePayment(id: string) {
  return useQuery({
    queryKey: ["payments", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Payment>>(`/payments/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useCustomerPayments(customerId: string) {
  return useQuery({
    queryKey: ["payments", "customer", customerId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<CustomerPaymentSummary>>(
        `/payments/customer/${customerId}`,
      );
      return res.data.data;
    },
    enabled: !!customerId,
    staleTime: 0,
  });
}

export function useSupplierPayments(supplierId: string) {
  return useQuery({
    queryKey: ["payments", "supplier", supplierId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<SupplierPaymentSummary>>(
        `/payments/supplier/${supplierId}`,
      );
      return res.data.data;
    },
    enabled: !!supplierId,
    staleTime: 0,
  });
}

type CreatePaymentPayload = {
  type: "RECEIPT" | "PAYMENT";
  entityType: "CUSTOMER" | "SUPPLIER";
  entityId: string;
  amount: number;
  paymentDate?: string;
  paymentMethod?: string;
  referenceNumber?: string;
  notes?: string;
  invoiceId?: string;
  purchaseOrderId?: string;
};

export function useCreatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreatePaymentPayload) => {
      const res = await api.post<ApiResponse<Payment>>("/payments", payload);
      return res.data.data;
    },
    onSuccess: (p) => {
      queryClient.invalidateQueries({ queryKey: ["payments", "list"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      if (p?.customerId) {
        queryClient.invalidateQueries({ queryKey: ["payments", "customer", p.customerId] });
      }
      if (p?.supplierId) {
        queryClient.invalidateQueries({ queryKey: ["payments", "supplier", p.supplierId] });
      }
    },
    onError: showToast.apiError,
  });
}

type BatchAllocation = {
  amount: number;
  invoiceId?: string;
  purchaseOrderId?: string;
};

type CreateBatchPaymentPayload = {
  type: "RECEIPT" | "PAYMENT";
  entityType: "CUSTOMER" | "SUPPLIER";
  entityId: string;
  paymentDate?: string;
  paymentMethod?: string;
  referenceNumber?: string;
  notes?: string;
  allocations: BatchAllocation[];
};

export function useCreateBatchPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateBatchPaymentPayload) => {
      const res = await api.post<ApiResponse<Payment[]>>("/payments/batch", payload);
      return res.data.data;
    },
    onSuccess: (payments) => {
      queryClient.invalidateQueries({ queryKey: ["payments", "list"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      const first = payments?.[0];
      if (first?.customerId) {
        queryClient.invalidateQueries({ queryKey: ["payments", "customer", first.customerId] });
      }
      if (first?.supplierId) {
        queryClient.invalidateQueries({ queryKey: ["payments", "supplier", first.supplierId] });
      }
      showToast.success(`${payments?.length ?? 0} payment(s) recorded.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeletePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/payments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      showToast.success("Payment deleted.");
    },
    onError: showToast.apiError,
  });
}
