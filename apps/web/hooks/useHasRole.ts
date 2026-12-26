"use client";

import { useMe } from "@/lib/queries/auth";
import type { Role } from "@/lib/constants";

export { useMe };

export function useHasRole(roles: Role[]): boolean {
  const { data: user } = useMe();
  if (!user) return false;
  return roles.includes(user.role as Role);
}
