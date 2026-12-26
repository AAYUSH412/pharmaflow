import { Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { AuthRequest } from '../middleware/auth';
import { prisma } from '@repo/database';
import { createAuditLog } from '../utils/audit';
import {
  LOCK_THRESHOLD,
  LOCK_DURATION_MINUTES,
  ACCESS_TOKEN_COOKIE_MS,
  REFRESH_TOKEN_COOKIE_MS,
} from '../utils/constants';
import { sendPasswordResetEmail } from '../services/email';
import { isDemoMode } from '../middleware/demo';

const ACCESS_TOKEN_EXPIRES_IN = (process.env.JWT_EXPIRES_IN || '5m') as jwt.SignOptions['expiresIn'];
const REFRESH_TOKEN_EXPIRES_IN = (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'];

const isProd = process.env.NODE_ENV === 'production';

function getCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
    maxAge,
  };
}

// Every refresh token carries a random jti. Without it, two tokens issued to the
// same user within the same second (iat has 1s resolution) are byte-identical,
// so their hashes collide on the unique `token` column (Prisma P2002).
function signRefreshToken(userId: string): string {
  return jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET!, {
    expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    jwtid: crypto.randomUUID(),
  });
}

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProd,
  sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
};

// Dummy bcrypt hash used to keep login timing constant when the user does not exist.
// Prevents email-enumeration attacks that measure response-time differences.
const BCRYPT_ROUNDS = 12;
const DUMMY_HASH = '$2b$12$abcdefghijklmnopqrstuvwxycdefghijklmnopqrs';

// Defensive assertion: if BCRYPT_ROUNDS changes, DUMMY_HASH must be updated too,
// otherwise bcrypt.compare timing diverges and re-introduces email enumeration.
const dummyHashRoundsStr = DUMMY_HASH.split('$')[2];
const dummyHashRounds = dummyHashRoundsStr ? parseInt(dummyHashRoundsStr, 10) : NaN;
if (Number.isNaN(dummyHashRounds) || dummyHashRounds !== BCRYPT_ROUNDS) {
  throw new Error(
    `DUMMY_HASH cost factor (${dummyHashRounds}) does not match BCRYPT_ROUNDS (${BCRYPT_ROUNDS}). ` +
    `Update DUMMY_HASH to prevent timing-based email enumeration.`
  );
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export const register = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password, firstName, lastName } = req.body;

    // Block registration if any user already exists — only the bootstrap admin may register
    const userCount = await prisma.user.count();
    if (userCount > 0) {
      res.status(403).json({
        success: false,
        error: 'Registration is disabled. Contact your administrator to create an account.',
      });
      return;
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      res.status(400).json({
        success: false,
        error: 'User already exists',
      });
      return;
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create the first (bootstrap) user as ADMIN
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: 'ADMIN',
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });

    // Generate tokens
    const accessToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: ACCESS_TOKEN_EXPIRES_IN }
    );

    const refreshToken = signRefreshToken(user.id);

    // Store refresh token in database
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await prisma.refreshToken.create({
      data: {
        token: hashToken(refreshToken),
        userId: user.id,
        expiresAt,
      },
    });

    // Set cookies
    res.cookie('accessToken', accessToken, getCookieOptions(ACCESS_TOKEN_COOKIE_MS));
    res.cookie('refreshToken', refreshToken, getCookieOptions(REFRESH_TOKEN_COOKIE_MS));

    await createAuditLog({
      userId: user.id,
      action: 'REGISTER',
      entity: 'User',
      entityId: user.id,
      req,
    });

    res.status(201).json({
      success: true,
      data: user,
      message: 'Registration successful',
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Find user (always run bcrypt.compare to prevent timing-based email enumeration)
    const user = await prisma.user.findUnique({ where: { email } });
    const hashToCompare = user?.passwordHash ?? DUMMY_HASH;
    const isValid = await bcrypt.compare(password, hashToCompare);

    // User missing or inactive — timing is already padded by the bcrypt call above
    if (!user || !user.isActive) {
      res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
      return;
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutesLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      res.status(423).json({
        success: false,
        error: `Account is locked. Try again in ${minutesLeft} minute(s).`,
      });
      return;
    }

    // Wrong password — apply lockout logic
    if (!isValid) {
      // Atomic increment — eliminates the read-then-write race that allowed
      // parallel requests to bypass the lockout threshold.
      await prisma.user.updateMany({
        where: { id: user.id },
        data: { failedLoginAttempts: { increment: 1 } },
      });

      // Re-read the updated counter to decide whether to lock
      const updatedUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { failedLoginAttempts: true, lockedUntil: true },
      });

      if (!isDemoMode() && updatedUser!.failedLoginAttempts >= LOCK_THRESHOLD) {
        await prisma.user.update({
          where: { id: user.id },
          data: { lockedUntil: new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000) },
        });
        res.status(423).json({
          success: false,
          error: `Account locked after ${LOCK_THRESHOLD} failed attempts. Try again in ${LOCK_DURATION_MINUTES} minutes.`,
        });
      } else {
        res.status(401).json({
          success: false,
          error: 'Invalid credentials',
        });
      }
      return;
    }

    // Reset failed attempts on successful login ONLY when the lockout window
    // has already expired (or wasn't set). Prevents an attacker from logging
    // in from a different IP to reset the counter while the lock is active.
    if (!user.lockedUntil || user.lockedUntil <= new Date()) {
      if (user.failedLoginAttempts > 0 || user.lockedUntil) {
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: 0, lockedUntil: null },
        });
      }
    }

    // Generate tokens
    const accessToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: ACCESS_TOKEN_EXPIRES_IN }
    );

    const refreshToken = signRefreshToken(user.id);

    // Store refresh token
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await prisma.refreshToken.create({
      data: {
        token: hashToken(refreshToken),
        userId: user.id,
        expiresAt,
      },
    });

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Set cookies
    res.cookie('accessToken', accessToken, getCookieOptions(ACCESS_TOKEN_COOKIE_MS));
    res.cookie('refreshToken', refreshToken, getCookieOptions(REFRESH_TOKEN_COOKIE_MS));

    await createAuditLog({
      userId: user.id,
      action: 'LOGIN',
      entity: 'User',
      entityId: user.id,
      req,
    });

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};


export const logout = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = req.cookies?.refreshToken;

    if (token) {
      await prisma.refreshToken.updateMany({
        where: { token: hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    res.clearCookie('accessToken', CLEAR_COOKIE_OPTIONS);
    res.clearCookie('refreshToken', CLEAR_COOKIE_OPTIONS);

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const refresh = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  let decoded: { id: string } | null = null;
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      res.status(401).json({
        success: false,
        error: 'Refresh token required',
      });
      return;
    }

    // Verify refresh token
    decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as {
      id: string;
    };

    // Check if token exists and is not revoked
    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { token: hashToken(refreshToken) },
    });

    if (!tokenRecord || tokenRecord.revokedAt || tokenRecord.expiresAt < new Date()) {
      res.status(401).json({
        success: false,
        error: 'Invalid or expired refresh token',
      });
      return;
    }

    // P2-12: Cross-check token ownership
    if (tokenRecord.userId !== decoded.id) {
      res.status(401).json({ success: false, error: 'Token mismatch' });
      return;
    }

    // Get user
    const user = await prisma.user.findUnique({ where: { id: decoded.id } });
    if (!user || !user.isActive) {
      res.status(401).json({
        success: false,
        error: 'User not found or inactive',
      });
      return;
    }

    // P1-13 + P1-14: Generate fresh access token (embeds current role)
    const accessToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: ACCESS_TOKEN_EXPIRES_IN }
    );

    const newRefreshToken = signRefreshToken(user.id);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // P1-13: Interactive transaction — revoke old token and detect concurrent reuse
    await prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { token: hashToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count === 0) {
        // Token was already revoked by a concurrent request — potential reuse attack
        throw Object.assign(new Error('TOKEN_ALREADY_USED'), { tokenAlreadyUsed: true });
      }
      await tx.refreshToken.create({
        data: {
          token: hashToken(newRefreshToken),
          userId: user.id,
          expiresAt,
        },
      });
    });

    res.cookie('accessToken', accessToken, getCookieOptions(ACCESS_TOKEN_COOKIE_MS));
    res.cookie('refreshToken', newRefreshToken, getCookieOptions(REFRESH_TOKEN_COOKIE_MS));

    res.json({
      success: true,
      message: 'Token refreshed successfully',
    });
  } catch (error) {
    if (error instanceof Error && 'tokenAlreadyUsed' in error) {
      // Token-family rotation: revoke ALL refresh tokens for this user
      // so an attacker who harvested an old token cannot keep using the family.
      if (decoded) {
        await prisma.refreshToken.updateMany({
          where: { userId: decoded.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      res.status(401).json({
        success: false,
        error: 'Refresh token already used or revoked. Please log in again.',
      });
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        error: 'Invalid refresh token',
      });
      return;
    }
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
      // Defensive: a duplicate token should be impossible with jti, but never 500 on refresh.
      res.status(401).json({ success: false, error: 'Session conflict. Please log in again.' });
      return;
    }
    next(error);
  }
};

export const getMe = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        createdAt: true,
        lastLoginAt: true,
      },
    });

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Get user
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found',
      });
      return;
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) {
      res.status(400).json({
        success: false,
        error: 'Current password is incorrect',
      });
      return;
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update password and revoke all other sessions
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await createAuditLog({
      userId: user.id,
      action: 'CHANGE_PASSWORD',
      entity: 'User',
      entityId: user.id,
      req,
    });

    // Clear auth cookies so the user must re-login
    res.clearCookie('accessToken', CLEAR_COOKIE_OPTIONS);
    res.clearCookie('refreshToken', CLEAR_COOKIE_OPTIONS);

    res.json({
      success: true,
      message: 'Password changed successfully. Please login with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email: rawEmail } = req.body;
    const email = rawEmail.toLowerCase().trim();

    const FIXED_DELAY_MS = 200;

    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      // Generate random token
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour expiry

      await prisma.passwordResetToken.create({
        data: { token: hashToken(token), userId: user.id, expiresAt },
      });

      // Send password reset email via Resend
      const emailResult = await sendPasswordResetEmail({ email, token });

      if (!emailResult.success) {
        await createAuditLog({
          userId: user.id,
          action: 'FORGOT_PASSWORD_EMAIL_FAILED',
          entity: 'User',
          entityId: user.id,
          changes: { resendError: emailResult.error },
          req,
        });
      }

      await createAuditLog({
        userId: user.id,
        action: 'FORGOT_PASSWORD',
        entity: 'User',
        entityId: user.id,
        req,
      });
    }

    // Fixed delay before returning — equalizes response time between
    // existing and non-existing emails, preventing timing-based enumeration.
    await new Promise((r) => setTimeout(r, FIXED_DELAY_MS));

    res.json({ success: true, message: 'If the email exists, a reset link has been sent.' });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { token, newPassword } = req.body;

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token: hashToken(token) },
    });

    if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
      res.status(400).json({
        success: false,
        error: 'Invalid or expired reset token',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { usedAt: new Date() },
      }),
      // Revoke all refresh tokens for this user (force logout)
      prisma.refreshToken.updateMany({
        where: { userId: resetToken.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await createAuditLog({
      userId: resetToken.userId,
      action: 'RESET_PASSWORD',
      entity: 'User',
      entityId: resetToken.userId,
      req,
    });

    res.json({ success: true, message: 'Password reset successfully. Please login with your new password.' });
  } catch (error) {
    next(error);
  }
};
