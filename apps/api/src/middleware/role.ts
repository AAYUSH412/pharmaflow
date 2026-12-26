import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';

export enum UserRole {
  ADMIN = 'ADMIN',
  SALES = 'SALES',
  PRODUCTION = 'PRODUCTION',
  ACCOUNTS = 'ACCOUNTS',
  VIEWER = 'VIEWER',
}

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required to access this resource',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role as UserRole)) {
      res.status(403).json({
        success: false,
        error: 'Insufficient permissions, required role(s): ' + allowedRoles.join(', '),
      });
      return;
    }

    next();
  };
};

// Role shortcuts
export const isAdmin = requireRole(UserRole.ADMIN);
export const isSales = requireRole(UserRole.SALES, UserRole.ADMIN);
export const isProduction = requireRole(UserRole.PRODUCTION, UserRole.ADMIN);
export const isAccounts = requireRole(UserRole.ACCOUNTS, UserRole.ADMIN);
export const isViewer = requireRole(UserRole.VIEWER, UserRole.SALES, UserRole.PRODUCTION, UserRole.ACCOUNTS, UserRole.ADMIN);
