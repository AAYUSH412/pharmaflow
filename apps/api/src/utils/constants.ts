/**
 * Q3 — Centralized application constants.
 * Replaces scattered magic numbers across controllers and server.ts
 * so there is a single source of truth for tunable values.
 */

// ─── Retry Limits ───────────────────────────────────────────────────────────
export const MAX_CREATE_ATTEMPTS = 3;

// ─── Auth / Security ────────────────────────────────────────────────────────
export const LOCK_THRESHOLD = 5;
export const LOCK_DURATION_MINUTES = 15;

// ─── Pagination / List Limits ─────────────────────────────────────────────
export const RELATED_LIST_LIMIT = 10;         // e.g. top N POs on supplier detail
export const AUDIT_LOG_DASHBOARD_LIMIT = 12;  // recent audit logs on dashboard — matches frontend display limit
export const EXPIRING_DOCUMENTS_LIMIT = 100;  // expiring docs alert (P5)

// ─── Cookie Durations (ms) ──────────────────────────────────────────────────
export const ACCESS_TOKEN_COOKIE_MS = 5 * 60 * 1000;              // 5 minutes
export const REFRESH_TOKEN_COOKIE_MS = 7 * 24 * 60 * 60 * 1000;   // 7 days

// ─── Background Job Intervals (ms) ──────────────────────────────────────────
export const REFRESH_TOKEN_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const AUDIT_LOG_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;    // 24 hours

// ─── Date-range Helpers (ms) ──────────────────────────────────────────────
export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const MS_PER_3_DAYS = 3 * MS_PER_DAY;
export const MS_PER_7_DAYS = 7 * MS_PER_DAY;
export const MS_PER_30_DAYS = 30 * MS_PER_DAY;
export const MS_PER_90_DAYS = 90 * MS_PER_DAY;
