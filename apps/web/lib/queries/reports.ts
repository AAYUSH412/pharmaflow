"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { currentFY } from "@/lib/financial-year";
import type { ApiResponse } from "@/types/api";
import type {
  RevenueReport, GstReport, TopCustomersReport, TopProductsReport,
  StockSummaryReport, PurchaseSummaryReport, BatchProductionReport,
} from "@/types/report";

export function useRevenueReport(fy?: string) {
  const fyParam = fy ?? currentFY();
  return useQuery({
    queryKey: ["reports", "revenue", fyParam],
    queryFn: async () => {
      const res = await api.get<ApiResponse<RevenueReport>>("/reports/revenue", { params: { fy: fyParam } });
      return res.data.data!;
    },
    staleTime: 60_000,
  });
}

export function useGstReport(fy?: string, month?: string) {
  const fyParam = fy ?? currentFY();
  return useQuery({
    queryKey: ["reports", "gst", fyParam, month ?? "all"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<GstReport>>("/reports/gst-summary", {
        params: { fy: fyParam, ...(month && month !== "all" ? { month } : {}) },
      });
      return res.data.data!;
    },
    staleTime: 60_000,
  });
}

export function useTopCustomersReport(fy?: string, limit = 10) {
  const fyParam = fy ?? currentFY();
  return useQuery({
    queryKey: ["reports", "top-customers", fyParam, limit],
    queryFn: async () => {
      const res = await api.get<ApiResponse<TopCustomersReport>>("/reports/top-customers", {
        params: { fy: fyParam, limit },
      });
      return res.data.data!;
    },
    staleTime: 60_000,
  });
}

export function useTopProductsReport(fy?: string, limit = 10) {
  const fyParam = fy ?? currentFY();
  return useQuery({
    queryKey: ["reports", "top-products", fyParam, limit],
    queryFn: async () => {
      const res = await api.get<ApiResponse<TopProductsReport>>("/reports/top-products", {
        params: { fy: fyParam, limit },
      });
      return res.data.data!;
    },
    staleTime: 60_000,
  });
}

export function useStockSummaryReport() {
  return useQuery({
    queryKey: ["reports", "stock-summary"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<StockSummaryReport>>("/reports/stock-summary");
      return res.data.data!;
    },
    staleTime: 30_000,
  });
}

export function usePurchaseSummaryReport(fy?: string) {
  const fyParam = fy ?? currentFY();
  return useQuery({
    queryKey: ["reports", "purchase-summary", fyParam],
    queryFn: async () => {
      const res = await api.get<ApiResponse<PurchaseSummaryReport>>("/reports/purchase-summary", {
        params: { fy: fyParam },
      });
      return res.data.data!;
    },
    staleTime: 60_000,
  });
}

export function useBatchProductionReport(fy?: string) {
  const fyParam = fy ?? currentFY();
  return useQuery({
    queryKey: ["reports", "batch-production", fyParam],
    queryFn: async () => {
      const res = await api.get<ApiResponse<BatchProductionReport>>("/reports/batch-production", {
        params: { fy: fyParam },
      });
      return res.data.data!;
    },
    staleTime: 60_000,
  });
}
