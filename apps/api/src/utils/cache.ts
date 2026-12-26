/**
 * Simple in-memory TTL cache for the Express backend.
 * No external dependency — no Redis needed.
 * Keys are flushed on process restart; suitable for CompanySettings, lookups, etc.
 */

interface CacheEntry<T> {
  value: T;
  expiry: number;
}

const store = new Map<string, CacheEntry<unknown>>();

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function getCached<T>(key: string, factory: () => T | Promise<T>, ttlMs = DEFAULT_TTL_MS): Promise<T> {
  const now = Date.now();
  const entry = store.get(key);

  if (entry && entry.expiry > now) {
    return Promise.resolve(entry.value as T);
  }

  // Stale or missing — compute and store
  return Promise.resolve(factory()).then((value) => {
    store.set(key, { value, expiry: now + ttlMs });
    return value;
  });
}

export function setCache<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  store.set(key, { value, expiry: Date.now() + ttlMs });
}

export function clearCache(key: string): void {
  store.delete(key);
}

export function clearAllCache(): void {
  store.clear();
}

export function getCacheStats(): { size: number; keys: string[] } {
  return { size: store.size, keys: Array.from(store.keys()) };
}

// ------------------------------------------------------------------
// Dedicated helpers for commonly-cached singleton data
// ------------------------------------------------------------------

import { prisma } from '@repo/database';

type CompanySettingsResult = Awaited<ReturnType<typeof prisma.companySettings.findFirst>>;

const COMPANY_SETTINGS_KEY = 'company-settings';
const COMPANY_SETTINGS_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function getCompanySettingsCached(): Promise<CompanySettingsResult> {
  return getCached<CompanySettingsResult>(
    COMPANY_SETTINGS_KEY,
    () => prisma.companySettings.findFirst(),
    COMPANY_SETTINGS_TTL_MS
  );
}

export function clearCompanySettingsCache(): void {
  clearCache(COMPANY_SETTINGS_KEY);
}
