import { z } from 'zod';
import type { SqlClient } from './sqlClient.js';

export const MAX_AUDIT_PAGE = 200;
const DEFAULT_AUDIT_PAGE = 50;

export const MODERATION_ACTIONS = ['hide_post', 'restore_post', 'delete_post', 'ban_user', 'unban_user'] as const;

const AuditEntrySchema = z.object({
  actorId: z.uuid(),
  action: z.enum(MODERATION_ACTIONS),
  targetId: z.string().min(1).max(200),
  reason: z.string().max(500).optional(),
});

export type AuditEntryInput = z.input<typeof AuditEntrySchema>;

export interface AuditEntry {
  id: string;
  actorId: string;
  action: string;
  targetId: string;
  reason: string | null;
  at: Date;
}

interface AuditRow {
  id: bigint | number | string;
  actor_id: string;
  action: string;
  target_id: string;
  reason: string | null;
  action_timestamp: Date;
}

/** Cố ý chỉ có thêm và đọc: bảng cũng có trigger chặn UPDATE/DELETE/TRUNCATE ở phía cơ sở dữ liệu. */
export interface AuditLogRepository {
  append(entry: AuditEntryInput): Promise<void>;
  listForTarget(targetId: string, limit?: number): Promise<AuditEntry[]>;
}

export function createAuditLogRepository(sql: SqlClient): AuditLogRepository {
  return {
    async append(input) {
      const entry = AuditEntrySchema.parse(input);
      await sql.execute(
        'INSERT INTO "moderation_audit_log" ("actor_id", "action", "target_id", "reason") VALUES ($1::uuid, $2, $3, $4)',
        [entry.actorId, entry.action, entry.targetId, entry.reason ?? null],
      );
    },

    async listForTarget(targetId, limit = DEFAULT_AUDIT_PAGE) {
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_AUDIT_PAGE) {
        throw new Error(`limit must be an integer between 1 and ${MAX_AUDIT_PAGE}`);
      }
      const rows = await sql.query<AuditRow>(
        'SELECT "id", "actor_id", "action", "target_id", "reason", "action_timestamp" FROM "moderation_audit_log" WHERE "target_id" = $1 ORDER BY "action_timestamp" DESC, "id" DESC LIMIT $2',
        [targetId, limit],
      );
      return rows.map((row) => ({
        id: String(row.id),
        actorId: row.actor_id,
        action: row.action,
        targetId: row.target_id,
        reason: row.reason,
        at: row.action_timestamp,
      }));
    },
  };
}
