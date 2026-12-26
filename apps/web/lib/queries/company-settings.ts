"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiResponse } from "@/types/api";
import type { CompanySettings, TermItem } from "@/types/company-settings";

// ─── Get (singleton) ──────────────────────────────────────────────────────────
export function useCompanySettings() {
  return useQuery({
    queryKey: ["company-settings"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<CompanySettings>>("/company-settings");
      return res.data.data;
    },
    staleTime: 60_000,
  });
}

// ─── Update ───────────────────────────────────────────────────────────────────
export function useUpdateCompanySettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<CompanySettings>) => {
      const res = await api.put<ApiResponse<CompanySettings>>(
        "/company-settings",
        payload,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-settings"] });
      showToast.success("Company settings saved.");
    },
    onError: showToast.apiError,
  });
}

// ─── Logo upload ──────────────────────────────────────────────────────────────
export function useUploadLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("logo", file);
      // Clear Content-Type so axios sets multipart/form-data with the correct boundary.
      // The axios instance default of application/json must not be sent for file uploads.
      const res = await api.post<ApiResponse<{ logoUrl: string }>>(
        "/company-settings/logo",
        formData,
        { headers: { "Content-Type": undefined } },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-settings"] });
      showToast.success("Logo uploaded.");
    },
    onError: showToast.apiError,
  });
}

// ─── Default terms ────────────────────────────────────────────────────────────
export function useDefaultTerms() {
  return useQuery({
    queryKey: ["company-settings", "terms-default"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<TermItem[]>>(
        "/company-settings/terms-default",
      );
      return res.data.data;
    },
    staleTime: Infinity,
  });
}

// ─── Reset terms ──────────────────────────────────────────────────────────────
export function useResetTerms() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiResponse<CompanySettings>>(
        "/company-settings/terms-reset",
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-settings"] });
      showToast.success("Terms reset to defaults.");
    },
    onError: showToast.apiError,
  });
}
