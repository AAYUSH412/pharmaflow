"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, Users, MessageSquare, FileText, Receipt,
  Building2, PackageSearch, CreditCard, FlaskConical,
  Package, Beaker, Layers, Wrench, Box, FolderOpen,
  BarChart3, UserCog, ShieldCheck, Settings, type LucideIcon,
} from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useHotkeys } from "@/hooks/useHotkeys";
import { useMe } from "@/lib/queries/auth";
import { NAV_CONFIG } from "@/lib/nav-config";
import type { Role } from "@/lib/constants";

// ─── Icon map (tree-shake safe) ───────────────────────────────────────────────
const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard, Users, MessageSquare, FileText, Receipt,
  Building2, PackageSearch, CreditCard, FlaskConical,
  Package, Beaker, Layers, Wrench, Box, FolderOpen,
  BarChart3, UserCog, ShieldCheck, Settings,
};

interface SearchPaletteProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function SearchPalette({ open: controlledOpen, onOpenChange }: SearchPaletteProps = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const router = useRouter();
  const { data: user } = useMe();

  useHotkeys("mod+k", () => setOpen(!open), { ignoreInputs: false });

  const filteredSections = useMemo(() => {
    if (!user) return [];
    return NAV_CONFIG
      .map((section) => ({
        ...section,
        items: section.items.filter(
          (item) => !item.roles || item.roles.includes(user.role as Role),
        ),
      }))
      .filter((s) => s.items.length > 0);
  }, [user]);

  function navigate(href: string) {
    router.push(href);
    setOpen(false);
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      aria-label="Global search palette"
    >
      <Command>
      <CommandInput placeholder="Search modules…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {filteredSections.map((section, idx) => (
          <span key={section.title}>
            {idx > 0 && <CommandSeparator />}
            <CommandGroup heading={section.title}>
              {section.items.map((item) => {
                const Icon = ICON_MAP[item.icon] ?? LayoutDashboard;
                return (
                  <CommandItem
                    key={item.href}
                    value={item.label}
                    onSelect={() => navigate(item.href)}
                    className="gap-2"
                  >
                    <Icon size={15} aria-hidden="true" className="text-[var(--color-foreground-subtle)]" />
                    {item.label}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </span>
        ))}
      </CommandList>
      </Command>
    </CommandDialog>
  );
}
