import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getRequiredRoles } from "@/lib/route-guards";
import type { Role } from "@/lib/constants";

const PUBLIC_PATHS = ["/login", "/forgot-password", "/reset-password", "/register", "/access-denied"];
const STATIC_PATHS = ["/_next", "/favicon.ico", "/logo.svg", "/api"];

function isPublic(path: string) {
  return PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

function isStatic(path: string) {
  return STATIC_PATHS.some((p) => path.startsWith(p));
}

/** Decode JWT payload without verifying signature (Edge-runtime safe). */
function decodeJwtPayload(token: string): { role?: string } | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    return JSON.parse(json) as { role?: string };
  } catch {
    return null;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip middleware for static assets and API routes
  if (isStatic(pathname)) {
    return NextResponse.next();
  }

  const hasAccessToken = request.cookies.has("accessToken");
  const hasRefreshToken = request.cookies.has("refreshToken");
  const isAuthenticated = hasAccessToken || hasRefreshToken;

  // Auth pages: redirect to dashboard if already authenticated
  if (isPublic(pathname) && isAuthenticated) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Protected pages: redirect to login if not authenticated
  if (!isPublic(pathname) && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("reason", "auth_required");
    return NextResponse.redirect(loginUrl);
  }

  // Role gating: decode access token and enforce route roles at the Edge
  if (hasAccessToken && !isPublic(pathname)) {
    const token = request.cookies.get("accessToken")?.value;
    const payload = token ? decodeJwtPayload(token) : null;
    const userRole = payload?.role;

    if (userRole) {
      const required = getRequiredRoles(pathname);
      if (required && !required.includes(userRole as Role)) {
        return NextResponse.redirect(new URL("/access-denied", request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg|api).*))"],
};
