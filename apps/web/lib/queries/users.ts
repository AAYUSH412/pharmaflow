"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { showToast } from "@/lib/toast";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { UserRecord, UserListParams } from "@/types/user";
import type { Role } from "@/lib/constants";

export function useUsers(params: UserListParams = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );
  return useQuery({
    queryKey: ["users", "list", cleanParams],
    queryFn: async () => {
      const res = await api.get<ApiListResponse<UserRecord>>("/users", { params: cleanParams });
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      role: Role;
    }) => {
      const res = await api.post<ApiResponse<UserRecord>>("/users", payload);
      return res.data.data!;
    },
    onSuccess: (u) => {
      queryClient.invalidateQueries({ queryKey: ["users", "list"] });
      showToast.success(`User ${u.email} created.`);
    },
    onError: showToast.apiError,
  });
}

export function useUpdateUser(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      firstName?: string;
      lastName?: string;
      role?: Role;
      isActive?: boolean;
    }) => {
      const res = await api.put<ApiResponse<UserRecord>>(`/users/${id}`, payload);
      return res.data.data!;
    },
    onSuccess: (u) => {
      queryClient.invalidateQueries({ queryKey: ["users", "list"] });
      showToast.success(`${u.email} updated.`);
    },
    onError: showToast.apiError,
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/users/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users", "list"] });
      showToast.success("User deactivated.");
    },
    onError: showToast.apiError,
  });
}

export function useActivateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.put(`/users/${id}/activate`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users", "list"] });
      showToast.success("User activated.");
    },
    onError: showToast.apiError,
  });
}

export function usePermanentDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/users/${id}/permanent`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users", "list"] });
      showToast.success("User permanently deleted.");
    },
    onError: showToast.apiError,
  });
}
