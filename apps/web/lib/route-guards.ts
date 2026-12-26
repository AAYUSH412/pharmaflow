import { NAV_CONFIG } from "./nav-config";
import type { Role } from "./constants";

/** Map of exact route paths to their allowed roles. */
export const ROUTE_ROLES: Record<string, Role[]> = Object.fromEntries(
  NAV_CONFIG.flatMap((section) =>
    section.items
      .filter((item) => item.roles)
      .map((item) => [item.href, item.roles!]),
  ),
);

/**
 * Return the required roles for a given path.
 * Falls back to parent segments (e.g. /batches/abc123 -> /batches).
 * Returns `undefined` if the route has no role restriction.
 */
export function getRequiredRoles(path: string): Role[] | undefined {
  if (ROUTE_ROLES[path]) return ROUTE_ROLES[path];
  const segments = path.split("/").filter(Boolean);
  for (let i = segments.length; i > 0; i--) {
    const candidate = "/" + segments.slice(0, i).join("/");
    if (ROUTE_ROLES[candidate]) return ROUTE_ROLES[candidate];
  }
  return undefined;
}
