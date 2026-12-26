import { AuthRequest } from '../middleware/auth';
import { prisma } from '@repo/database';

interface AuditLogParams {
  userId: string;
  action: string;
  entity: string;
  entityId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  /** @deprecated Pass `before` and `after` instead for proper diff recording */
  changes?: Record<string, unknown>;
  req?: AuthRequest;
}

function diffRecords(
  before: Record<string, unknown> = {},
  after: Record<string, unknown> = {},
): Record<string, { old: unknown; new: unknown }> {
  const diff: Record<string, { old: unknown; new: unknown }> = {};
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of keys) {
    const oldVal = before[key] ?? null;
    const newVal = after[key] ?? null;
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      diff[key] = { old: oldVal, new: newVal };
    }
  }
  return diff;
}

export async function createAuditLog(params: AuditLogParams): Promise<void> {
  const { userId, action, entity, entityId, req } = params;
  const before = params.before;
  const after = params.after ?? params.changes;

  let changes: Record<string, { old: unknown; new: unknown }> | undefined;

  if (before !== undefined || after !== undefined) {
    const diff = diffRecords(before, after);
    if (Object.keys(diff).length > 0) changes = diff;
  }

  await prisma.auditLog.create({
    data: {
      userId,
      action,
      entity,
      entityId,
      changes: changes ? (changes as object) : undefined,
      ipAddress: req?.ip || req?.socket?.remoteAddress,
      userAgent: req?.headers?.['user-agent'],
    },
  });
}