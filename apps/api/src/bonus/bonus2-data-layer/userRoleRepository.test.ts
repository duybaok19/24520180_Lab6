import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { createUserRoleRepository, UnknownRoleError } from './userRoleRepository.js';
import type { SqlClient } from './sqlClient.js';

const user = '3f2b8c1e-5d4a-4b6f-9a1c-2e7d8f9a0b1c';

function fakeSql(options: { roleRows?: unknown[]; inserted?: number; nameRows?: unknown[] } = {}) {
  const sql = {
    execute: vi.fn(async (_text: string, _values: readonly unknown[]) => options.inserted ?? 1),
    query: vi.fn(async (text: string, _values: readonly unknown[]) => (text.includes('FROM "roles" WHERE') ? (options.roleRows ?? [{ id: 2 }]) : (options.nameRows ?? []))),
  };
  return sql as unknown as SqlClient & typeof sql;
}

describe('createUserRoleRepository', () => {
  describe('assignRole', () => {
    it('looks the role up by name, then inserts idempotently with parameters, and reports a new assignment', async () => {
      const sql = fakeSql();
      const created = await createUserRoleRepository(sql).assignRole(user, 'moderator');
      expect(created).toBe(true);
      expect(sql.query.mock.calls[0]).toEqual(['SELECT "id" FROM "roles" WHERE "name" = $1', ['moderator']]);
      expect(sql.execute.mock.calls[0]).toEqual([
        'INSERT INTO "user_roles" ("user_id", "role_id") VALUES ($1::uuid, $2) ON CONFLICT ("user_id", "role_id") DO NOTHING',
        [user, 2],
      ]);
    });

    it('reports false when the user already had the role', async () => {
      expect(await createUserRoleRepository(fakeSql({ inserted: 0 })).assignRole(user, 'moderator')).toBe(false);
    });

    it('throws UnknownRoleError for a role that does not exist, and inserts nothing', async () => {
      const sql = fakeSql({ roleRows: [] });
      await expect(createUserRoleRepository(sql).assignRole(user, 'wizard')).rejects.toBeInstanceOf(UnknownRoleError);
      expect(sql.execute).not.toHaveBeenCalled();
    });

    it('rejects a user id that is not a uuid, and an empty or oversized role name, before any query', async () => {
      const sql = fakeSql();
      const repo = createUserRoleRepository(sql);
      await expect(repo.assignRole('user-1', 'moderator')).rejects.toBeInstanceOf(ZodError);
      await expect(repo.assignRole(user, '')).rejects.toBeInstanceOf(ZodError);
      await expect(repo.assignRole(user, 'r'.repeat(65))).rejects.toBeInstanceOf(ZodError);
      expect(sql.query).not.toHaveBeenCalled();
      expect(sql.execute).not.toHaveBeenCalled();
    });

    it('keeps hostile role names out of the statement text', async () => {
      const sql = fakeSql();
      await createUserRoleRepository(sql).assignRole(user, "x' OR '1'='1");
      expect(String(sql.query.mock.calls[0]?.[0])).not.toContain('OR');
      expect(sql.query.mock.calls[0]?.[1]).toEqual(["x' OR '1'='1"]);
    });
  });

  describe('rolesOf', () => {
    it('returns the role names of a user, sorted by the database', async () => {
      const sql = fakeSql({ nameRows: [{ name: 'admin' }, { name: 'moderator' }] });
      const roles = await createUserRoleRepository(sql).rolesOf(user);
      expect(roles).toEqual(['admin', 'moderator']);
      expect(sql.query.mock.calls[0]).toEqual([
        'SELECT r."name" FROM "user_roles" ur JOIN "roles" r ON r."id" = ur."role_id" WHERE ur."user_id" = $1::uuid ORDER BY r."name"',
        [user],
      ]);
    });

    it('rejects a user id that is not a uuid', async () => {
      const sql = fakeSql();
      await expect(createUserRoleRepository(sql).rolesOf('1; DROP TABLE users')).rejects.toBeInstanceOf(ZodError);
      expect(sql.query).not.toHaveBeenCalled();
    });
  });
});
