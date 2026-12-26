import { Router } from 'express';
import { z } from 'zod';
import {
  getUsers,
  getUser,
  createUser,
  updateUser,
  deleteUser,
  activateUser,
  permanentDeleteUser,
} from '../controllers/users.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { isAdmin } from '../middleware/role';

const router: ReturnType<typeof Router> = Router();

const getUsersSchema = z.object({
  query: z.object({
    search: z.string().optional(),
    page: z.string().regex(/^\d+$/).optional(),
    limit: z.string().regex(/^\d+$/).optional(),
    role: z.enum(['ADMIN', 'SALES', 'PRODUCTION', 'ACCOUNTS', 'VIEWER']).optional(),
  }),
});

const createUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email').transform((v) => v.toLowerCase().trim()),
    password: z.string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    role: z.enum(['ADMIN', 'SALES', 'PRODUCTION', 'ACCOUNTS', 'VIEWER']).optional(),
  }),
});

const updateUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email').transform((v) => v.toLowerCase().trim()).optional(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    role: z.enum(['ADMIN', 'SALES', 'PRODUCTION', 'ACCOUNTS', 'VIEWER']).optional(),
    isActive: z.boolean().optional(),
    password: z.string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character')
      .optional(),
  }),
});

// All user management routes require authentication + admin role
router.use(authenticate);
router.use(isAdmin);

router.get('/', validate(getUsersSchema), getUsers);
router.get('/:id', getUser);
router.post('/', validate(createUserSchema), createUser);
router.put('/:id', validate(updateUserSchema), updateUser);
router.delete('/:id', deleteUser);
router.put('/:id/activate', activateUser);
router.delete('/:id/permanent', permanentDeleteUser);

export default router;