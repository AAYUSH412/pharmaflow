import { Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import { AuthRequest } from '../middleware/auth';
import { prisma, Prisma } from '@repo/database';
import type { Role } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import { parsePagination } from '../utils/pagination';

export const getUsers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { search = '', role = '' } = req.query;
    const { page, take, skip } = parsePagination(req.query);

    const where: Prisma.UserWhereInput = {};

    if (search) {
      where.OR = [
        { firstName: { contains: search as string, mode: 'insensitive' } },
        { lastName: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (role) {
      where.role = role as Role;
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          isActive: true,
          createdAt: true,
          lastLoginAt: true,
          _count: {
            select: {
              refreshTokens: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      success: true,
      data: users,
      meta: {
        page,
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid user id' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        lastLoginAt: true,
      },
    });

    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

export const createUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email: rawEmail, password, firstName, lastName, role = 'VIEWER' } = req.body;
    const email = rawEmail.toLowerCase().trim();

    // Check if user exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      res.status(409).json({ success: false, error: 'User with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: { email, passwordHash, firstName, lastName, role },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entity: 'User',
      entityId: user.id,
      changes: { email, role, firstName, lastName },
      req,
    });

    res.status(201).json({
      success: true,
      data: user,
      message: 'User created successfully',
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ success: false, error: 'User with this email already exists' });
      return;
    }
    next(error);
  }
};

export const updateUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid user id' });
      return;
    }

    const targetUserExists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!targetUserExists) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    // P1-11: Prevent self-role-demotion
    if (id === req.user!.id && req.body.role && req.body.role !== 'ADMIN') {
      res.status(400).json({ success: false, error: 'You cannot demote yourself' });
      return;
    }

    // P1-12: Prevent removing last admin
    if ((req.body.role && req.body.role !== 'ADMIN') || req.body.isActive === false) {
      const targetUser = await prisma.user.findUnique({ where: { id }, select: { role: true } });
      if (targetUser?.role === 'ADMIN') {
        const adminCount = await prisma.user.count({
          where: { role: 'ADMIN', isActive: true },
        });
        if (adminCount <= 1) {
          res.status(400).json({
            success: false,
            error: 'Cannot remove the last active admin',
          });
          return;
        }
      }
    }

    const allowedFields = ['firstName', 'lastName', 'role', 'isActive', 'email'];
    const updateData: Record<string, unknown> = {};
    const changes: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        const value = field === 'email'
          ? req.body[field].toLowerCase().trim()
          : req.body[field];
        updateData[field] = value;
        changes[field] = value;
      }
    }

    // If password is provided, hash it
    if (req.body.password) {
      updateData.passwordHash = await bcrypt.hash(req.body.password, 12);
      changes.password = '(updated)';
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData as Prisma.UserUpdateInput,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entity: 'User',
      entityId: id,
      changes,
      req,
    });

    res.json({
      success: true,
      data: user,
      message: 'User updated successfully',
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ success: false, error: 'A user with this email already exists' });
      return;
    }
    next(error);
  }
};

export const activateUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid user id' }); return; }

    const existing = await prisma.user.findUnique({ where: { id }, select: { id: true, isActive: true } });
    if (!existing) { res.status(404).json({ success: false, error: 'User not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'User is already active' }); return; }

    await prisma.user.update({ where: { id }, data: { isActive: true } });
    await createAuditLog({ userId: req.user!.id, action: 'UPDATE', entity: 'User', entityId: id, before: { isActive: false }, after: { isActive: true }, req });
    res.json({ success: true, message: 'User activated successfully' });
  } catch (error) { next(error); }
};

export const permanentDeleteUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) { res.status(400).json({ success: false, error: 'Invalid user id' }); return; }
    if (id === req.user!.id) { res.status(400).json({ success: false, error: 'Cannot permanently delete yourself' }); return; }

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, isActive: true, _count: { select: { auditLogs: true } } },
    });
    if (!existing) { res.status(404).json({ success: false, error: 'User not found' }); return; }
    if (existing.isActive) { res.status(400).json({ success: false, error: 'Deactivate the user before permanently deleting' }); return; }
    if (existing._count.auditLogs > 0) {
      res.status(409).json({ success: false, error: 'Cannot permanently delete: user has activity history. Users who have performed actions can only be deactivated.' });
      return;
    }

    await prisma.user.delete({ where: { id } });
    res.json({ success: true, message: 'User permanently deleted' });
  } catch (error) { next(error); }
};

export const deleteUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) {
      res.status(400).json({ success: false, error: 'Invalid user id' });
      return;
    }

    // Prevent self-deactivation
    if (id === req.user!.id) {
      res.status(400).json({ success: false, error: 'Cannot deactivate yourself' });
      return;
    }

    // P1-12: Prevent deactivating the last admin
    const targetUser = await prisma.user.findUnique({ where: { id }, select: { role: true } });
    if (!targetUser) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }
    if (targetUser.role === 'ADMIN') {
      const adminCount = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
      if (adminCount <= 1) {
        res.status(400).json({ success: false, error: 'Cannot deactivate the last active admin' });
        return;
      }
    }

    await prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'DELETE',
      entity: 'User',
      entityId: id,
      changes: { isActive: false },
      req,
    });

    res.json({
      success: true,
      message: 'User deactivated successfully',
    });
  } catch (error) {
    next(error);
  }
};