import { Router } from 'express';
import {
  getStats,
  getRecentActivity,
  getAlerts,
  getMonthlyRevenue,
  getFinancialSummary,
} from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';

const router: ReturnType<typeof Router> = Router();

router.use(authenticate);

// All dashboard endpoints are readable by every authenticated role
const allRoles = requireRole(
  UserRole.ADMIN,
  UserRole.ACCOUNTS,
  UserRole.SALES,
  UserRole.PRODUCTION,
  UserRole.VIEWER
);

router.get('/stats', allRoles, getStats);
router.get('/recent-activity', allRoles, getRecentActivity);
router.get('/alerts', allRoles, getAlerts);
router.get('/revenue/monthly', allRoles, getMonthlyRevenue);
router.get('/financial-summary', allRoles, getFinancialSummary);

export default router;
