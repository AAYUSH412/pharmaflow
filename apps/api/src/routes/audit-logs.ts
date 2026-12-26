import { Router } from 'express';
import { getAuditLogs, getAuditLog } from '../controllers/audit-logs.controller';
import { authenticate } from '../middleware/auth';
import { requireRole, UserRole } from '../middleware/role';

const router: ReturnType<typeof Router> = Router();

router.use(authenticate);
router.use(requireRole(UserRole.ADMIN));

router.get('/', getAuditLogs);
router.get('/:id', getAuditLog);

export default router;
