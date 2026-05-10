/**
 * Audit logger — non-blocking, async write to audit_logs table.
 *
 * Usage:
 *   writeAuditLog({ userId, agencyId, accountId, action: "contact.create",
 *                   entityType: "contact", entityId: "42",
 *                   after: newContact, ipAddress, userAgent })
 *
 * The write is fire-and-forget (errors are caught + logged, never thrown).
 */

import { db, auditLogsTable } from "@workspace/db";
import type { InsertAuditLog } from "@workspace/db";

export type AuditLogInput = Omit<InsertAuditLog, "id" | "createdAt">;

/**
 * Write an audit log entry asynchronously.
 * Errors are silently caught — auditing must never fail a business request.
 */
export function writeAuditLog(entry: AuditLogInput): void {
  // Fire-and-forget: intentionally not awaited
  db.insert(auditLogsTable)
    .values(entry)
    .catch((err: unknown) => {
      console.error("[audit] Failed to write audit log:", err);
    });
}

/**
 * Build an audit entry for a mutation (before + after snapshot).
 * Call this inside your route handler after you know the new state.
 */
export function buildMutationAudit(opts: {
  userId: number | null;
  agencyId?: number | null;
  accountId?: number | null;
  action: string;
  entityType: string;
  entityId: string | number;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ipAddress?: string;
  userAgent?: string;
  description?: string;
}): AuditLogInput {
  return {
    userId: opts.userId ?? null,
    agencyId: opts.agencyId ?? null,
    accountId: opts.accountId ?? null,
    action: opts.action,
    entityType: opts.entityType,
    entityId: String(opts.entityId),
    before: opts.before ?? null,
    after: opts.after ?? null,
    ipAddress: opts.ipAddress,
    userAgent: opts.userAgent,
    description: opts.description,
  };
}
