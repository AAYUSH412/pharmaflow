import { Router } from 'express';
import { z } from 'zod';
import {
  getRevenueReport,
  getTopCustomers,
  getTopProducts,
  getStockSummary,
  getGstSummary,
  getPurchaseSummary,
  getBatchProductionReport,
} from '../controllers/reports.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';
import { validate } from '../middleware/validation';

const router: ReturnType<typeof Router> = Router();

// ─── Validation schemas ───────────────────────────────────────────────────────

const fySchema = z
  .string()
  .regex(/^\d{2}-\d{2}$/, 'fy must be in YY-YY format (e.g. 25-26)')
  .optional();

const fyReportSchema = z.object({ query: z.object({ fy: fySchema }) });

const fyLimitSchema = z.object({
  query: z.object({
    fy: fySchema,
    limit: z.string().regex(/^\d+$/, 'limit must be a number').optional(),
  }),
});

const fyMonthSchema = z.object({
  query: z.object({
    fy: fySchema,
    month: z
      .string()
      .regex(/^([1-9]|1[0-2])$/, 'month must be 1–12')
      .optional(),
  }),
});

// ─── All routes require authentication ───────────────────────────────────────

router.use(authenticate);

// Financial reports — ADMIN + ACCOUNTS only
router.get(
  '/revenue',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS),
  validate(fyReportSchema),
  getRevenueReport
);

router.get(
  '/gst-summary',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS),
  validate(fyMonthSchema),
  getGstSummary
);

// Sales reports — ADMIN + ACCOUNTS + SALES
router.get(
  '/top-customers',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.SALES),
  validate(fyLimitSchema),
  getTopCustomers
);

router.get(
  '/top-products',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.SALES),
  validate(fyLimitSchema),
  getTopProducts
);

// Operations reports — ADMIN + ACCOUNTS + PRODUCTION
router.get(
  '/stock-summary',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.PRODUCTION),
  getStockSummary
);

router.get(
  '/purchase-summary',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.PRODUCTION),
  validate(fyReportSchema),
  getPurchaseSummary
);

router.get(
  '/batch-production',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTS, UserRole.PRODUCTION),
  validate(fyReportSchema),
  getBatchProductionReport
);

export default router;
