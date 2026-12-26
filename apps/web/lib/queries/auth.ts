"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/lib/axios";
import type { User, ApiResponse } from "@/types/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface LoginPayload {
  email: string;
  password: string;
}

interface ForgotPasswordPayload {
  email: string;
}

interface ResetPasswordPayload {
  token: string;
  password: string;
  confirmPassword: string;
}

interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useMe() {
  return useQuery<User>({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<User>>("/auth/me");
      return res.data.data;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useLogin() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (payload: LoginPayload) => {
      const res = await api.post<ApiResponse<User>>("/auth/login", payload);
      return res.data.data;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(["auth", "me"], user);
      router.replace("/dashboard");
    },
    onError: () => {
      // Error is handled inline by LoginForm — no toast here
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async () => {
      await api.post("/auth/logout");
    },
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.clear();
      router.replace("/login?reason=logout");
    },
    onError: async () => {
      // Force logout even if API fails
      await queryClient.cancelQueries();
      queryClient.clear();
      router.replace("/login?reason=logout");
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: async (payload: ForgotPasswordPayload) => {
      const res = await api.post<ApiResponse<{ message: string }>>(
        "/auth/forgot-password",
        payload
      );
      return res.data;
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      const message = error.response?.data?.message ?? "Could not send reset email. Please try again.";
      toast.error(message);
    },
  });
}

export function useResetPassword() {
  const router = useRouter();

  return useMutation({
    mutationFn: async (payload: ResetPasswordPayload) => {
      const res = await api.post<ApiResponse<{ message: string }>>(
        "/auth/reset-password",
        payload
      );
      return res.data;
    },
    onSuccess: () => {
      toast.success("Password reset successfully. Please log in.");
      router.replace("/login");
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      const message = error.response?.data?.message ?? "Could not reset password. The link may have expired.";
      toast.error(message);
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (payload: ChangePasswordPayload) => {
      const res = await api.put<ApiResponse<{ message: string }>>(
        "/auth/change-password",
        payload
      );
      return res.data;
    },
    onSuccess: async () => {
      toast.success("Password changed. Please sign in again.");
      await queryClient.cancelQueries();
      queryClient.clear();
      router.replace("/login?reason=logout");
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      const message = error.response?.data?.message ?? "Could not change password. Please try again.";
      toast.error(message);
    },
  });
}
