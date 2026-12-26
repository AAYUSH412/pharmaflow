"use client";

import { useCallback, useEffect, useState } from "react";

export interface RecentItem {
  id: string;
  label: string;
  href: string;
  entityType: string;
  visitedAt: number;
}

const KEY = "pharmaflow-recently-viewed";
const MAX_ITEMS = 8;

function load(): RecentItem[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

function save(items: RecentItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
}

/** Call on any detail page to record a visit. */
export function useTrackRecentlyViewed(item: Omit<RecentItem, "visitedAt"> | null) {
  useEffect(() => {
    if (!item) return;
    const existing = load().filter((r) => r.href !== item.href);
    const updated: RecentItem[] = [{ ...item, visitedAt: Date.now() }, ...existing].slice(0, MAX_ITEMS);
    save(updated);
  }, [item?.href]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Read the recently-viewed list (reactive to localStorage changes in same tab). */
export function useRecentlyViewed() {
  const [items, setItems] = useState<RecentItem[]>([]);

  useEffect(() => {
    setItems(load());

    function onStorage(e: StorageEvent) {
      if (e.key === KEY) setItems(load());
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const clear = useCallback(() => {
    save([]);
    setItems([]);
  }, []);

  return { items, clear };
}
