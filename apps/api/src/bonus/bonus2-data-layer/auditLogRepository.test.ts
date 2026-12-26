import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { createAuditLogRepository, MAX_AUDIT_PAGE } from './auditLogRepository.js';
import type { SqlClient } from './sqlClient.js';

const actor = '3f2b8c1e-5d4a-4b6f-9a1c-2e7d8f9a0b1c';

function fakeSql(rows: unknown[] = []) {
  const sql = {
    execute: vi.fn(async (_text: string, _values: readonly unknown[]) => 1),
    query: vi.fn(async (_text: string, _values: readonly unknown[]) => rows),
  };
  return sql as unknown as SqlClient & typeof sql;
}

describe('createAuditLogRepository', () => {
  it('exposes only append and listForTarget: there is no way to update or delete an entry', () => {
    const repo = createAuditLogRepository(fakeSql());
    expect(Object.keys(repo).sort()).toEqual(['append', 'listForTarget']);
  });

  describe('append', () => {
    it('inserts one row with a parameterized statement', async () => {
      const sql = fakeSql();
      await createAuditLogRepository(sql).append({ actorId: actor, action: 'hide_post', targetId: 'post-1', reason: 'Spam' });
      expect(sql.execute).toHaveBeenCalledTimes(1);
      const [text, values] = sql.execute.mock.calls[0] ?? [];
      expect(text).toBe(
        'INSERT INTO "moderation_audit_log" ("actor_id", "action", "target_id", "reason") VALUES ($1::uuid, $2, $3, $4)',
      );
      expect(values).toEqual([actor, 'hide_post', 'post-1', 'Spam']);
    });

    it('stores a missing reason as NULL', async () => {
      const sql = fakeSql();
      await createAuditLogRepository(sql).append({ actorId: actor, action: 'ban_user', targetId: 'user-9' });
      expect(sql.execute.mock.calls[0]?.[1]).toEqual([actor, 'ban_user', 'user-9', null]);
    });

    it('keeps hostile text out of the statement: it only travels as a value', async () => {
      const sql = fakeSql();
      const evil = "x'); DROP TABLE users;--";
      await createAuditLogRepository(sql).append({ actorId: actor, action: 'hide_post', targetId: evil, reason: evil });
      const [text, values] = sql.execute.mock.calls[0] ?? [];
      expect(String(text)).not.toContain('DROP');
      expect(values).toContain(evil);
    });

    it.each([
      ['an actor that is not a uuid', { actorId: 'user-1', action: 'hide_post', targetId: 't' }],
      ['an unknown action', { actorId: actor, action: 'rm -rf', targetId: 't' }],
      ['an empty target', { actorId: actor, action: 'hide_post', targetId: '' }],
      ['a target longer than 200 characters', { actorId: actor, action: 'hide_post', targetId: 't'.repeat(201) }],
      ['a reason longer than 500 characters', { actorId: actor, action: 'hide_post', targetId: 't', reason: 'r'.repeat(501) }],
    ])('rejects %s without touching the database', async (_label, entry) => {
      const sql = fakeSql();
      await expect(createAuditLogRepository(sql).append(entry as never)).rejects.toBeInstanceOf(ZodError);
      expect(sql.execute).not.toHaveBeenCalled();
    });

    it('accepts boundary lengths (200 characters of target, 500 of reason)', async () => {
      const sql = fakeSql();
      await createAuditLogRepository(sql).append({ actorId: actor, action: 'hide_post', targetId: 't'.repeat(200), reason: 'r'.repeat(500) });
      expect(sql.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('listForTarget', () => {
    it('reads newest first through the (target_id, action_timestamp) index, with a limit', async () => {
      const sql = fakeSql();
      await createAuditLogRepository(sql).listForTarget('post-1', 20);
      const [text, values] = sql.query.mock.calls[0] ?? [];
      expect(text).toBe(
        'SELECT "id", "actor_id", "action", "target_id", "reason", "action_timestamp" FROM "moderation_audit_log" WHERE "target_id" = $1 ORDER BY "action_timestamp" DESC, "id" DESC LIMIT $2',
      );
      expect(values).toEqual(['post-1', 20]);
    });

    it('defaults to 50 rows', async () => {
      const sql = fakeSql();
      await createAuditLogRepository(sql).listForTarget('post-1');
      expect(sql.query.mock.calls[0]?.[1]).toEqual(['post-1', 50]);
    });

    it('caps the page size at MAX_AUDIT_PAGE and rejects a limit that is not a positive integer', async () => {
      const sql = fakeSql();
      const repo = createAuditLogRepository(sql);
      expect(MAX_AUDIT_PAGE).toBe(200);
      await repo.listForTarget('p', 200);
      expect(sql.query.mock.calls[0]?.[1]).toEqual(['p', 200]);
      for (const bad of [0, -1, 1.5, 201]) {
        await expect(repo.listForTarget('p', bad)).rejects.toThrow(/limit/i);
      }
      expect(sql.query).toHaveBeenCalledTimes(1);
    });

    it('maps rows to camelCase entries (bigint id becomes a string)', async () => {
      const at = new Date('2026-12-26T10:00:00.000Z');
      const sql = fakeSql([{ id: 12n, actor_id: actor, action: 'hide_post', target_id: 'post-1', reason: null, action_timestamp: at }]);
      const entries = await createAuditLogRepository(sql).listForTarget('post-1');
      expect(entries).toEqual([{ id: '12', actorId: actor, action: 'hide_post', targetId: 'post-1', reason: null, at }]);
    });
  });
});
