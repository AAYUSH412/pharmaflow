"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import type { ApiListResponse, ApiResponse } from "@/types/api";
import type { AuditLogEntry } from "@/types/audit-log";

export interface AuditLogParams {
  entityType?: string;
  entityId?: string;
  userId?: string;
  action?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export function useAuditLogs(params: AuditLogParams = {}) {
  return useQuery({
    queryKey: ["audit-logs", "list", params],
    queryFn: async () => {
      const { entityType, ...rest } = params;
      const res = await api.get<ApiListResponse<AuditLogEntry>>("/audit-logs", {
        params: {
          ...rest,
          // Backend uses 'entity' not 'entityType' as the filter param
          ...(entityType ? { entity: entityType } : {}),
          limit: params.limit ?? 20,
          page: params.page ?? 1,
        },
      });
      return res.data;
    },
    staleTime: 0,
  });
}

export function useAuditLog(id: string) {
  return useQuery({
    queryKey: ["audit-logs", "detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<AuditLogEntry>>(`/audit-logs/${id}`);
      return res.data.data;
    },
    enabled: !!id,
    staleTime: 0,
  });
}
