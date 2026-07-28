import { Injectable, Module } from "@nestjs/common";
import { db } from "@excelrx/database";
import { auditLogs, type AuditAction } from "@excelrx/database";

export interface AuditEntry {
  actorId: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Single insert path for audit_logs. IMPORTANT:
 *
 *   SECURITY: This table is APPEND-ONLY. The schema (`packages/database/src/
 *   schema/audit.ts`) and the CI grep gate (see Phase B notes / .github/)
 *   enforce that nothing in the codebase ever calls `db.update(auditLogs)`
 *   or `db.delete(auditLogs)`. If you need to add such a call somewhere, you
 *   are doing something wrong — audit logs are never editable.
 *
 *   The DB role itself should `REVOKE UPDATE, DELETE ON audit_logs` from the
 *   application user in production so even a DB compromise cannot rewrite
 *   history. That's a DBA concern, not a code concern, but it is relied upon.
 *
 * We deliberately do NOT await before returning from auth flows where the
 * caller doesn't need to know the audit row has flushed (audit is a side
 * effect). For now, callers pass through the ip/ua they captured at the
 * controller boundary so audit rows are self-contained.
 */
@Injectable()
export class AuditService {
  async log(entry: AuditEntry): Promise<void> {
    try {
      await db.insert(auditLogs).values({
        actorId: entry.actorId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        oldData: entry.oldData ?? null,
        newData: entry.newData ?? null,
        ipAddress: entry.ipAddress ?? null,
        userAgent: entry.userAgent ?? null,
      });
    } catch (err) {
      // Audit-log failure must NEVER break the user's primary operation
      // (registration, login, etc.) — append-only audit is a side effect.
      // We surface the failure with console.error so monitoring catches it.
      console.error("[audit] failed to write:", entry.action, err);
    }
  }
}

@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
