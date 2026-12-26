import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const prismaDir = join(import.meta.dirname, '..', '..', '..', 'prisma');
const schema = readFileSync(join(prismaDir, 'schema.prisma'), 'utf8');
const migration = readFileSync(join(prismaDir, 'migrations', '20261226000000_init', 'migration.sql'), 'utf8');
const config = readFileSync(join(prismaDir, '..', 'prisma.config.ts'), 'utf8');

const normalized = migration.replace(/\s+/g, ' ');

describe('migration.sql (PostgreSQL)', () => {
  it('creates the four tables', () => {
    for (const table of ['users', 'roles', 'user_roles', 'moderation_audit_log']) {
      expect(normalized).toContain(`CREATE TABLE "${table}"`);
    }
  });

  it('makes user_roles a normalized join table with a composite primary key', () => {
    expect(normalized).toContain('CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id", "role_id")');
  });

  it('indexes every foreign key column (the primary key covers user_id, role_id needs its own index)', () => {
    expect(normalized).toContain('CREATE INDEX "user_roles_role_id_idx" ON "user_roles"("role_id")');
    expect(normalized).toContain('CREATE INDEX "moderation_audit_log_actor_id_idx" ON "moderation_audit_log"("actor_id")');
  });

  it('has the composite (target_id, action_timestamp) index on the audit log, in that order', () => {
    expect(normalized).toContain(
      'CREATE INDEX "moderation_audit_log_target_id_action_timestamp_idx" ON "moderation_audit_log"("target_id", "action_timestamp")',
    );
  });

  it('deletes role assignments with their user, but never lets a user delete take the audit trail with it', () => {
    expect(normalized).toMatch(/"user_roles_user_id_fkey" FOREIGN KEY \("user_id"\) REFERENCES "users"\("id"\) ON DELETE CASCADE/);
    expect(normalized).toMatch(/"user_roles_role_id_fkey" FOREIGN KEY \("role_id"\) REFERENCES "roles"\("id"\) ON DELETE RESTRICT/);
    expect(normalized).toMatch(/"moderation_audit_log_actor_id_fkey" FOREIGN KEY \("actor_id"\) REFERENCES "users"\("id"\) ON DELETE RESTRICT/);
  });

  it('makes the audit log append-only with a trigger that rejects UPDATE, DELETE and TRUNCATE', () => {
    expect(normalized).toContain('RAISE EXCEPTION');
    expect(normalized).toMatch(/CREATE TRIGGER "moderation_audit_log_no_update_delete" BEFORE UPDATE OR DELETE ON "moderation_audit_log" FOR EACH ROW/);
    expect(normalized).toMatch(/CREATE TRIGGER "moderation_audit_log_no_truncate" BEFORE TRUNCATE ON "moderation_audit_log" FOR EACH STATEMENT/);
  });

  it('keeps timestamps timezone-aware and emails unique', () => {
    expect(normalized).toContain('"action_timestamp" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP');
    expect(normalized).toContain('CREATE UNIQUE INDEX "users_email_key" ON "users"("email")');
    expect(normalized).toContain('CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name")');
  });
});

describe('schema.prisma', () => {
  it('targets PostgreSQL and maps models to the snake_case tables of the migration', () => {
    expect(schema).toContain('provider = "postgresql"');
    for (const table of ['users', 'roles', 'user_roles', 'moderation_audit_log']) {
      expect(schema).toContain(`@@map("${table}")`);
    }
  });

  it('declares the same indexes as the migration', () => {
    expect(schema).toContain('@@id([userId, roleId])');
    expect(schema).toContain('@@index([roleId])');
    expect(schema).toContain('@@index([actorId])');
    expect(schema).toContain('@@index([targetId, actionTimestamp])');
  });

  it('keeps the same restrict/cascade rules as the migration', () => {
    expect(schema).toMatch(/user\s+User\s+@relation\(fields: \[userId\], references: \[id\], onDelete: Cascade\)/);
    expect(schema).toMatch(/role\s+Role\s+@relation\(fields: \[roleId\], references: \[id\], onDelete: Restrict\)/);
    expect(schema).toMatch(/actor\s+User\s+@relation\(fields: \[actorId\], references: \[id\], onDelete: Restrict\)/);
  });
});

describe('no secrets in the database files', () => {
  it('has no connection string or password in any of them; the URL comes from DATABASE_URL', () => {
    for (const text of [schema, migration, config]) {
      expect(text).not.toMatch(/postgres(ql)?:\/\//i);
      expect(text).not.toMatch(/password\s*[:=]/i);
    }
    expect(config).toContain('DATABASE_URL');
  });
});
