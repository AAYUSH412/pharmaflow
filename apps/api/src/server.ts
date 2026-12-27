import express, { Router } from 'express';
import type { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import dotenv from 'dotenv';
import logger from './utils/logger';
import { getStatusPage } from './utils/serverweb';
import {
  REFRESH_TOKEN_CLEANUP_INTERVAL_MS,
  AUDIT_LOG_CLEANUP_INTERVAL_MS,
} from './utils/constants';
import { authenticate } from './middleware/auth';
import { getStorageDriverName } from './services/storage';
import filesRoutes from './routes/files';
import { demoGuard, isDemoMode } from './middleware/demo';

// Load environment variables
dotenv.config({ path: '.env.local' });

// Startup env var validation
const requiredEnvVars = [
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'DATABASE_URL',
  'CLIENT_URL',
] as const;
for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    // logger is not yet initialised here — console.error is intentional
    console.error(`FATAL: Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}

// Storage driver: S3 needs credentials; local disk needs nothing extra.
const storageDriver = getStorageDriverName();
if (storageDriver === 's3') {
  for (const envVar of ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']) {
    if (!process.env[envVar]) {
      console.error(`FATAL: STORAGE_DRIVER=s3 but ${envVar} is missing`);
      process.exit(1);
    }
  }
}

// P2-11: Warn if NODE_ENV is not explicitly set (unset = treated as production for safety)
if (!process.env.NODE_ENV) {
  logger.warn('NODE_ENV is not set — defaulting to restrictive (production) behaviour. Set NODE_ENV=development for verbose error responses.');
}

const app: Express = express();

// Any reverse proxy (Render, nginx, …) sets X-Forwarded-For; without this
// express-rate-limit throws ERR_ERL_UNEXPECTED_X_FORWARDED_FOR and crashes.
app.set('trust proxy', 1);

const PORT = process.env.PORT || 4000;

// Some proxies pass IP:PORT in X-Forwarded-For (e.g. "1.2.3.4:60831").
// express-rate-limit calls isIP() which rejects the port suffix and throws
// ERR_ERL_INVALID_IP_ADDRESS — crashing the process. Strip the port here.
const sanitizeIp = (req: import('express').Request): string => {
  const raw = req.ip ?? req.socket?.remoteAddress ?? 'unknown';
  return raw.replace(/:\d+$/, '').replace(/^::ffff:/, '');
};

// Rate limiting configuration
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  keyGenerator: sanitizeIp,
  validate: { keyGeneratorIpFallback: false } as never,
  message: { success: false, error: 'Too many requests, please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  keyGenerator: sanitizeIp,
  validate: { keyGeneratorIpFallback: false } as never,
  message: { success: false, error: 'Too many authentication attempts, please try again later.' }
});

// 60 req / 5 min — safe for platform liveness probes (~12/min) yet blocks DoS loops
const healthLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  keyGenerator: sanitizeIp,
  validate: { keyGeneratorIpFallback: false } as never,
  message: { success: false, error: 'Too many health check requests.' },
});

// Middleware
if (process.env.NODE_ENV === 'development') {
  app.use((_req, _res, next) => {
    const start = Date.now();
    _res.on('finish', () => {
      const ms = Date.now() - start;
      const color = _res.statusCode >= 500 ? '\x1b[31m' : _res.statusCode >= 400 ? '\x1b[33m' : '\x1b[32m';
      console.log(`${color}${_req.method}\x1b[0m ${_req.url} ${_res.statusCode} ${ms}ms`);
    });
    next();
  });
}
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'", "blob:"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      // 'unsafe-inline' needed for the inline <script> in the status page
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      connectSrc: ["'self'"],
    },
  },
}));
// CLIENT_URL may hold several comma-separated origins; trailing slashes are ignored.
const normalizeOrigin = (o: string) => o.trim().replace(/\/+$/, '').toLowerCase();
const allowedOrigins = new Set(
  (process.env.CLIENT_URL || 'http://localhost:3000').split(',').map(normalizeOrigin).filter(Boolean)
);
const warnedOrigins = new Set<string>();
app.use(cors({
  origin: (origin, callback) => {
    // Optional: allow preview deploys, e.g. CORS_ORIGIN_SUFFIX=-myteam.vercel.app
    const suffix = process.env.CORS_ORIGIN_SUFFIX;
    if (
      !origin ||
      allowedOrigins.has(normalizeOrigin(origin)) ||
      origin.startsWith('http://localhost:') ||
      (suffix && origin.endsWith(suffix))
    ) {
      callback(null, true);
      return;
    }
    // Reject without throwing: the browser blocks the response, the server doesn't 500.
    if (!warnedOrigins.has(origin)) {
      warnedOrigins.add(origin);
      logger.warn({ origin, allowed: [...allowedOrigins] }, 'CORS: origin not allowed (check CLIENT_URL)');
    }
    callback(null, false);
  },
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/api/', limiter); // Apply general rate limit to all API routes
app.use('/api', demoGuard); // DEMO_MODE=true: block account/settings/upload changes

// Home page — HTML generated inline (no static file dependency)
app.get('/', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(getStatusPage());
});

// SC3: GET /health — single lightweight liveness probe (DB only, no external calls).
// Removed /health/deep: for a 20–30 person business, external API health probes are
// overkill and waste resources (Resend API calls billed per request).
app.get('/health', healthLimiter, async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'OK', uptime: Math.floor(process.uptime()) });
  } catch {
    res.status(503).json({ status: 'ERROR', uptime: Math.floor(process.uptime()) });
  }
});

// Files: public assets (logo) for every driver; signed private files for the local driver
app.use('/files', filesRoutes);

// Routes (imports)
import authRoutes from './routes/auth';
import suppliersRoutes from './routes/suppliers';
import customersRoutes from './routes/customers';
import inquiriesRoutes from './routes/inquiries';
import purchaseOrdersRoutes from './routes/purchase-orders';
import rawMaterialsRoutes from './routes/raw-materials';
import formulationsRoutes from './routes/formulations';
import batchesRoutes from './routes/batches';
import documentsRoutes from './routes/documents';
import companySettingsRoutes from './routes/company-settings';
import packagingRoutes from './routes/packaging';
import invoicesRoutes from './routes/invoices';
import quotationsRoutes from './routes/quotations';
import productsRoutes from './routes/products';
import equipmentRoutes from './routes/equipment';
import paymentsRoutes from './routes/payments';
import usersRoutes from './routes/users';
import auditLogsRoutes from './routes/audit-logs';
import dashboardRoutes from './routes/dashboard';
import reportsRoutes from './routes/reports';

// Route registry: [path, router, rateLimiter?]
const routeEntries: [string, ReturnType<typeof Router>, ...(ReturnType<typeof rateLimit> | undefined)[]][] = [
  ['/auth', authRoutes, authLimiter],
  ['/suppliers', suppliersRoutes],
  ['/customers', customersRoutes],
  ['/inquiries', inquiriesRoutes],
  ['/purchase-orders', purchaseOrdersRoutes],
  ['/raw-materials', rawMaterialsRoutes],
  ['/formulations', formulationsRoutes],
  ['/batches', batchesRoutes],
  ['/documents', documentsRoutes],
  ['/company-settings', companySettingsRoutes],
  ['/packaging', packagingRoutes],
  ['/invoices', invoicesRoutes],
  ['/quotations', quotationsRoutes],
  ['/products', productsRoutes],
  ['/equipment', equipmentRoutes],
  ['/payments', paymentsRoutes],
  ['/users', usersRoutes],
  ['/audit-logs', auditLogsRoutes],
  ['/dashboard', dashboardRoutes],
  ['/reports', reportsRoutes],
];

// Mount under /api/v1 (current) and /api (backward compat — remove after one release cycle)
for (const [routePath, router, limiter] of routeEntries) {
  const middlewares = limiter ? [limiter] : [];
  app.use(`/api/v1${routePath}`, ...middlewares, router);
  app.use(`/api${routePath}`, ...middlewares, router);
}

import { prisma } from '@repo/database';
import { errorHandler } from './middleware/error';

// 404 handler for unmatched routes
app.use('*', (_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// Error handler
app.use(errorHandler);

// Start server
const server = app.listen(PORT, () => {
  // P3-7: structured log replaces console.log banner
  const memUsage = process.memoryUsage();

  // SC2: Note when the V8 heap is not explicitly capped (helps avoid OOM during PDF bursts)
  const nodeOptions = process.env.NODE_OPTIONS || '';
  const hasMemoryCap = nodeOptions.includes('--max-old-space-size');
  if (!hasMemoryCap) {
    logger.info(
      'NODE_OPTIONS has no --max-old-space-size; consider setting it to ~75% of available RAM ' +
      'to prevent OOM kills during concurrent PDF generation.'
    );
  }

  logger.info(
    {
      port: PORT,
      env: process.env.NODE_ENV ?? 'development',
      storage: storageDriver,
      demoMode: isDemoMode(),
      healthUrl: `http://localhost:${PORT}/health`,
      // P4 + SC2: Memory baseline on startup
      memory: {
        rssMB: Math.round(memUsage.rss / 1024 / 1024),
        heapTotalMB: Math.round(memUsage.heapTotal / 1024 / 1024),
        heapUsedMB: Math.round(memUsage.heapUsed / 1024 / 1024),
        externalMB: Math.round(memUsage.external / 1024 / 1024),
        maxOldSpaceSizeMB: hasMemoryCap ? parseInt(nodeOptions.match(/max-old-space-size=(\d+)/)?.[1] || '0', 10) : 'unset',
      },
    },
    'PharmaFlow API started',
  );
});
// P3-5: Tighten request timeout from 30 s to 15 s
server.timeout = 60000;

// P2-13: Run stale/revoked refresh-token cleanup every 6 h (was: on every logout)
const cleanupRefreshTokens = () => {
  prisma.refreshToken
    .deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { revokedAt: { not: null } },
        ],
      },
    })
    .catch(() => {});
};
// Run once on boot so cold starts don't delay cleanup by up to 6 h
cleanupRefreshTokens();
setInterval(cleanupRefreshTokens, REFRESH_TOKEN_CLEANUP_INTERVAL_MS);

// Audit log retention: delete entries older than 90 days, runs once every 24 h
const AUDIT_RETENTION_DAYS = Number(process.env.AUDIT_RETENTION_DAYS ?? 90);
const cleanupAuditLogs = () => {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - AUDIT_RETENTION_DAYS);
  prisma.auditLog
    .deleteMany({ where: { createdAt: { lt: cutoff } } })
    .then((r) => {
      if (r.count > 0) logger.info({ deleted: r.count }, 'Audit log retention: pruned old entries');
    })
    .catch((err: unknown) => logger.error({ err }, 'Audit log retention cleanup failed'));
};
// Run once on boot so cold starts don't delay cleanup by up to 24 h
cleanupAuditLogs();
setInterval(cleanupAuditLogs, AUDIT_LOG_CLEANUP_INTERVAL_MS);

// Graceful shutdown with bounded wait (most platforms SIGKILL ~10 s after SIGTERM)
const shutdown = async (signal: string) => {
  logger.info({ signal }, 'Shutdown signal received — closing gracefully');
  const forceExit = setTimeout(() => {
    logger.warn('Graceful shutdown timed out — forcing exit');
    prisma.$disconnect().finally(() => process.exit(1));
  }, 8000);
  try {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    clearTimeout(forceExit);
    await prisma.$disconnect();
    logger.info('Server closed. Goodbye.');
    process.exit(0);
  } catch {
    clearTimeout(forceExit);
    await prisma.$disconnect();
    process.exit(1);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
