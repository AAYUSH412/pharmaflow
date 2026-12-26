"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import type { ApiResponse } from "@/types/api";
import type {
  DashboardStats,
  RecentActivityItem,
  DashboardAlerts,
  MonthlyRevenuePoint,
  FinancialSummary,
} from "@/types/dashboard";

export function useDashboardStats() {
  return useQuery({
    queryKey: ["dashboard", "stats"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<DashboardStats>>("/dashboard/stats");
      return res.data.data;
    },
    staleTime: 60_000,
  });
}

export function useRecentActivity() {
  return useQuery({
    queryKey: ["dashboard", "recent-activity"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<RecentActivityItem[]>>("/dashboard/recent-activity");
      return res.data.data;
    },
    staleTime: 30_000,
  });
}

export function useDashboardAlerts() {
  return useQuery({
    queryKey: ["dashboard", "alerts"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<DashboardAlerts>>("/dashboard/alerts");
      return res.data.data;
    },
    staleTime: 60_000,
  });
}

export function useMonthlyRevenue() {
  return useQuery({
    queryKey: ["dashboard", "revenue"],
    queryFn: async () => {
      const res = await api.get<{ success: boolean; data: MonthlyRevenuePoint[]; meta: { financialYear: string } }>(
        "/dashboard/revenue/monthly",
      );
      return { data: res.data.data, financialYear: res.data.meta?.financialYear };
    },
    staleTime: 60_000,
  });
}

export function useFinancialSummary() {
  return useQuery({
    queryKey: ["dashboard", "financial-summary"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<FinancialSummary>>("/dashboard/financial-summary");
      return res.data.data;
    },
    staleTime: 60_000,
  });
}
