"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_CONFIG } from "@/lib/nav-config";
import { useMe } from "@/lib/queries/auth";
import { useDashboardAlerts } from "@/lib/queries/dashboard";
import type { Role } from "@/lib/constants";
import { SidebarSection } from "./SidebarSection";
import { TooltipProvider } from "@/components/ui/tooltip";

const COLLAPSED_KEY = "sidebar-collapsed";

export function Sidebar() {
  const { data: user } = useMe();
  const { data: alerts } = useDashboardAlerts();
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);

  const totalAlerts = alerts
    ? Object.values(alerts.summary).reduce((sum, n) => sum + (n ?? 0), 0)
    : 0;

  useEffect(() => {
    const stored = localStorage.getItem(COLLAPSED_KEY);
    const isCollapsedStored = stored === "true";
    if (isCollapsedStored) setCollapsed(true);
    // Sync CSS variable so fixed form sticky bars align with actual sidebar width
    document.documentElement.style.setProperty(
      "--sidebar-width",
      isCollapsedStored ? "64px" : "240px",
    );
    setMounted(true);
  }, []);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(COLLAPSED_KEY, String(next));
    document.documentElement.style.setProperty("--sidebar-width", next ? "64px" : "240px");
  }

  const filteredSections = NAV_CONFIG.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => !item.roles || (user && item.roles.includes(user.role as Role))
    ),
  })).filter((section) => section.items.length > 0);

  const isCollapsed = mounted && collapsed;

  return (
    <TooltipProvider delayDuration={400}>
      <aside
        data-no-print
        className={cn(
          "sticky top-0 flex h-screen shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] duration-200",
          isCollapsed ? "w-16" : "w-[240px]",
        )}
        aria-label="Main navigation"
      >
        {/* Logo */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-[var(--color-border)]",
            isCollapsed ? "justify-center" : "px-4 gap-2.5",
          )}
        >
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
          >
            <Image
              src="/logo.svg"
              alt="PharmaFlow logo"
              width={28}
              height={28}
              className="shrink-0"
              priority
            />
            {!isCollapsed && (
              <span className="text-[15px] font-semibold tracking-tight text-[var(--color-foreground)]">
                PharmaFlow
              </span>
            )}
          </Link>
        </div>

        {/* Nav items */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <nav className={cn("flex flex-col", isCollapsed ? "px-3.5 py-2" : "px-3 py-2")}>
            {filteredSections.map((section) => (
              <SidebarSection
                key={section.title}
                section={section}
                collapsed={isCollapsed}
                badges={totalAlerts > 0 ? { "/alerts": totalAlerts } : undefined}
              />
            ))}
          </nav>
        </div>

        {/* Collapse toggle */}
        <div
          className={cn(
            "flex shrink-0 border-t border-[var(--color-border)] p-3",
            isCollapsed ? "justify-center" : "justify-end",
          )}
        >
          <button
            onClick={toggle}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--color-foreground-subtle)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-foreground)] transition-colors duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
          >
            {isCollapsed
              ? <PanelLeftOpen size={16} aria-hidden="true" />
              : <PanelLeftClose size={16} aria-hidden="true" />
            }
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
