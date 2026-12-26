"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useMe } from "@/lib/queries/auth";
import { getRequiredRoles } from "@/lib/route-guards";

/**
 * Client-side auth + role guard for the dashboard layout.
 *
 * Because the dashboard layout is now a Server Component, this wrapper
 * handles the interactive checks (auth state, role-based redirects) that
 * require browser APIs (localStorage, cookies, navigation).
 *
 * Children of this component can be Server Components — Next.js will
 * stream their rendered HTML while this guard is evaluating auth.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { data: user, isLoading, isError } = useMe();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && (!user || isError)) {
      router.replace("/login");
      return;
    }
    if (!isLoading && user && pathname) {
      const required = getRequiredRoles(pathname);
      if (required && !required.includes(user.role)) {
        router.replace("/access-denied");
      }
    }
  }, [user, isLoading, isError, pathname, router]);

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading">
        <div className="h-7 w-48 animate-pulse rounded-md bg-[var(--color-border)]" />
        <div className="h-4 w-80 animate-pulse rounded-md bg-[var(--color-border)]" />
      </div>
    );
  }

  if (!user) return null;

  return <>{children}</>;
}
