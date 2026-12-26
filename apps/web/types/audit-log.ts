export interface AuditLogUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  userId: string | null;
  user: AuditLogUser | null;
  changes: Record<string, { old: unknown; new: unknown }> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}
