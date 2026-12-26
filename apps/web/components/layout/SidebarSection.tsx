"use client";

import { useState, useEffect } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarNavItem } from "./SidebarNavItem";
import type { NavSection } from "@/lib/nav-config";

interface SidebarSectionProps {
  section: NavSection;
  collapsed: boolean;
  badges?: Record<string, number>;
}

export function SidebarSection({ section, collapsed, badges }: SidebarSectionProps) {
  const storageKey = `sidebar-section-${section.title.toLowerCase().replace(/\s+/g, "-")}`;
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(storageKey);
    if (stored !== null) setOpen(stored !== "false");
  }, [storageKey]);

  function toggle() {
    const next = !open;
    setOpen(next);
    localStorage.setItem(storageKey, String(next));
  }

  // Icon-only mode: no section headers, show all items as icons
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-0.5 py-2">
        {section.items.map((item) => (
          <SidebarNavItem
            key={item.href}
            label={item.label}
            href={item.href}
            icon={item.icon}
            collapsed
            badge={badges?.[item.href]}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="py-1.5">
      <button
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded-md px-2.5 py-1 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground-muted)] transition-colors duration-75"
      >
        <span>{section.title}</span>
        <ChevronRight
          size={12}
          aria-hidden="true"
          className={cn("transition-transform duration-200", open && "rotate-90")}
        />
      </button>

      {open && (
        <div className="mt-0.5 flex flex-col gap-0.5">
          {section.items.map((item) => (
            <SidebarNavItem
              key={item.href}
              label={item.label}
              href={item.href}
              icon={item.icon}
              collapsed={false}
              badge={badges?.[item.href]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
