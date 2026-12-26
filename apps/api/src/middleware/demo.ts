/**
 * Public-demo guard (DEMO_MODE=true).
 *
 * Visitors can use the app normally (create inquiries, invoices, batches, generate PDFs…),
 * and the database is reset on a schedule. Only actions that could lock other visitors out,
 * leak abuse into storage, or change shared configuration are blocked:
 *   - account management: register, change/reset password, users CRUD
 *   - company settings (incl. logo)
 *   - file uploads (documents, packaging artwork)
 */
import type { Request, Response, NextFunction } from 'express';

export const isDemoMode = (): boolean => process.env.DEMO_MODE === 'true';

const BLOCKED: Array<{ method: string | '*'; pattern: RegExp }> = [
  { method: 'POST', pattern: /^\/auth\/(register|forgot-password|reset-password)$/ },
  { method: 'PUT', pattern: /^\/auth\/change-password$/ },
  { method: '*', pattern: /^\/users(\/|$)/ },
  { method: '*', pattern: /^\/company-settings(\/|$)/ },
  { method: 'POST', pattern: /^\/documents\/upload$/ },
  { method: 'POST', pattern: /^\/packaging\/[^/]+\/files$/ },
];

export function demoGuard(req: Request, res: Response, next: NextFunction): void {
  if (!isDemoMode() || req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  // Mounted at /api — strip the optional version prefix
  const path = req.path.replace(/^\/v1(?=\/)/, '');
  const blocked = BLOCKED.some(
    (rule) => (rule.method === '*' || rule.method === req.method) && rule.pattern.test(path)
  );
  if (blocked) {
    res.status(403).json({
      success: false,
      error: 'This action is disabled in the public demo. Run PharmaFlow yourself to try it!',
      demo: true,
    });
    return;
  }
  next();
}
