"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/lib/constants";
import { useHasRole } from "@/hooks/useHasRole";

interface RoleGateProps {
  roles: Role[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
  /** If true, redirect to /dashboard instead of rendering fallback when access is denied */
  redirectOnDeny?: boolean;
}

export function RoleGate({
  roles,
  children,
  fallback = null,
  redirectOnDeny = false,
}: RoleGateProps) {
  const allowed = useHasRole(roles);
  const router = useRouter();

  useEffect(() => {
    if (!allowed && redirectOnDeny) {
      router.replace("/dashboard");
    }
  }, [allowed, redirectOnDeny, router]);

  if (!allowed) {
    if (redirectOnDeny) return null;
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
