import { z } from 'zod';
import type { SqlClient } from './sqlClient.js';

export class UnknownRoleError extends Error {
  constructor(roleName: string) {
    super(`Unknown role: ${roleName}`);
    this.name = 'UnknownRoleError';
  }
}

const UserIdSchema = z.uuid();
const RoleNameSchema = z.string().min(1).max(64);

export interface UserRoleRepository {
  /** Trả về true nếu vừa gán mới, false nếu người dùng đã có quyền này. */
  assignRole(userId: string, roleName: string): Promise<boolean>;
  rolesOf(userId: string): Promise<string[]>;
}

export function createUserRoleRepository(sql: SqlClient): UserRoleRepository {
  return {
    async assignRole(userId, roleName) {
      const id = UserIdSchema.parse(userId);
      const name = RoleNameSchema.parse(roleName);
      const [role] = await sql.query<{ id: number }>('SELECT "id" FROM "roles" WHERE "name" = $1', [name]);
      if (!role) throw new UnknownRoleError(name);
      const inserted = await sql.execute(
        'INSERT INTO "user_roles" ("user_id", "role_id") VALUES ($1::uuid, $2) ON CONFLICT ("user_id", "role_id") DO NOTHING',
        [id, role.id],
      );
      return inserted > 0;
    },

    async rolesOf(userId) {
      const id = UserIdSchema.parse(userId);
      const rows = await sql.query<{ name: string }>(
        'SELECT r."name" FROM "user_roles" ur JOIN "roles" r ON r."id" = ur."role_id" WHERE ur."user_id" = $1::uuid ORDER BY r."name"',
        [id],
      );
      return rows.map((row) => row.name);
    },
  };
}
