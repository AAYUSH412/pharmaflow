"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, MessageSquare, FileText, Receipt,
  Building2, PackageSearch, CreditCard, FlaskConical,
  Package, Beaker, Layers, Wrench, Box, FolderOpen,
  BarChart3, UserCog, ShieldCheck, Settings, BellDot,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard, Users, MessageSquare, FileText, Receipt,
  Building2, PackageSearch, CreditCard, FlaskConical,
  Package, Beaker, Layers, Wrench, Box, FolderOpen,
  BarChart3, UserCog, ShieldCheck, Settings, BellDot,
};

interface SidebarNavItemProps {
  label: string;
  href: string;
  icon: string;
  collapsed: boolean;
  badge?: number;
}

export function SidebarNavItem({ label, href, icon, collapsed, badge }: SidebarNavItemProps) {
  const pathname = usePathname();
  const isActive =
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  const Icon = ICON_MAP[icon] ?? LayoutDashboard;
  const showBadge = badge != null && badge > 0;

  const link = (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex h-9 items-center gap-2.5 rounded-md text-body transition-colors duration-[80ms]",
        collapsed ? "w-9 justify-center" : "pr-2.5",
        isActive
          ? [
              "bg-[var(--color-primary-tint)] font-medium text-[var(--color-primary)]",
              collapsed ? "" : "border-l-2 border-[var(--color-primary)] pl-2",
            ]
          : [
              "text-[var(--color-foreground-muted)]",
              "hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-foreground)]",
              collapsed ? "" : "pl-2.5",
            ],
      )}
    >
      <Icon size={16} aria-hidden="true" className="shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
      {!collapsed && showBadge && (
        <span className="ml-auto flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-micro font-semibold text-white">
          {badge! > 99 ? "99+" : badge}
        </span>
      )}
      {collapsed && showBadge && (
        <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[var(--color-danger)]" aria-hidden="true" />
      )}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={12}>
          {label}{showBadge ? ` (${badge})` : ""}
        </TooltipContent>
      </Tooltip>
    );
  }

  return link;
}
