"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ClipboardList, Clock, FileText, Plus, Receipt, Search, ShoppingCart, X } from "lucide-react";
import { Breadcrumb } from "./Breadcrumb";
import { UserMenu } from "./UserMenu";
import { SearchPalette } from "./SearchPalette";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed";

function useLiveClock() {
  // null on first SSR render to avoid hydration mismatch — set after mount
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return now;
}

export function TopBar() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { items: recentItems, clear: clearRecent } = useRecentlyViewed();
  const now = useLiveClock();

  const isMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <>
      <header data-no-print className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] px-6">
        <Breadcrumb />

        <div className="flex items-center gap-3">
          {/* Live IST clock */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.4, userSelect: "none", paddingRight: "14px", borderRight: "1px solid var(--color-border)" }}>
            <span style={{ fontSize: "14px", fontWeight: 600, color: "var(--color-foreground)", letterSpacing: "-0.01em" }}>
              {now?.toLocaleDateString("en-IN", {
                weekday: "short",
                day: "2-digit",
                month: "short",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              }) ?? " "}
            </span>
            <span style={{ fontSize: "12px", fontWeight: 500, color: "var(--color-foreground-subtle)", fontVariantNumeric: "tabular-nums" }}>
              {now?.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true,
                timeZone: "Asia/Kolkata",
              }) ?? " "}
            </span>
          </div>

          {/* Quick-create dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 px-2 gap-1">
                <Plus size={13} aria-hidden="true" />
                <span className="hidden md:inline text-small">New</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel className="text-caption">Create new</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/invoices/new" className="flex items-center gap-2 text-small cursor-pointer">
                  <Receipt size={13} aria-hidden="true" /> Invoice
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/quotations/new" className="flex items-center gap-2 text-small cursor-pointer">
                  <FileText size={13} aria-hidden="true" /> Quotation
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/purchase-orders/new" className="flex items-center gap-2 text-small cursor-pointer">
                  <ShoppingCart size={13} aria-hidden="true" /> Purchase Order
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/inquiries/new" className="flex items-center gap-2 text-small cursor-pointer">
                  <ClipboardList size={13} aria-hidden="true" /> Inquiry
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Recently-viewed dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Recently viewed">
                <Clock size={14} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="flex items-center justify-between px-2 py-1">
                <DropdownMenuLabel className="text-caption p-0">Recently viewed</DropdownMenuLabel>
                {recentItems.length > 0 && (
                  <button onClick={clearRecent} className="text-caption text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground)] flex items-center gap-0.5">
                    <X size={10} /> Clear
                  </button>
                )}
              </div>
              <DropdownMenuSeparator />
              {recentItems.length === 0 ? (
                <p className="px-2 py-3 text-center text-caption text-[var(--color-foreground-subtle)]">
                  No recent records
                </p>
              ) : (
                recentItems.map((item) => (
                  <DropdownMenuItem key={item.href} asChild>
                    <Link href={item.href} className="flex flex-col gap-0 cursor-pointer">
                      <span className="text-small font-medium truncate">{item.label}</span>
                      <span className="text-caption text-[var(--color-foreground-subtle)]">{item.entityType}</span>
                    </Link>
                  </DropdownMenuItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Cmd+K hint button */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className={cn(
              "hidden md:flex items-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)]",
              "px-3 h-8 text-small text-[var(--color-foreground-subtle)]",
              "hover:border-[var(--color-border-strong)] hover:text-[var(--color-foreground-muted)] transition-colors duration-75",
            )}
            aria-label="Open search palette"
          >
            <Search size={13} aria-hidden="true" />
            <span>Search…</span>
            <kbd className="ml-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 text-caption font-mono text-[var(--color-foreground-subtle)]">
              {isMac ? "⌘K" : "Ctrl+K"}
            </kbd>
          </button>

          <UserMenu />
        </div>
      </header>

      <SearchPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  );
}
