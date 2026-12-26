import { describe, expect, it, vi } from 'vitest';
import { createPrismaSqlClient, type PrismaRaw } from './sqlClient.js';

function fakePrisma() {
  return {
    $executeRawUnsafe: vi.fn(async (_text: string, ..._values: unknown[]) => 3),
    $queryRawUnsafe: vi.fn(async (_text: string, ..._values: unknown[]) => [{ a: 1 }]),
  } as unknown as PrismaRaw & { $executeRawUnsafe: ReturnType<typeof vi.fn>; $queryRawUnsafe: ReturnType<typeof vi.fn> };
}

describe('createPrismaSqlClient', () => {
  it('passes the statement text and the values separately to $executeRawUnsafe', async () => {
    const prisma = fakePrisma();
    const sql = createPrismaSqlClient(prisma);
    const affected = await sql.execute('DELETE FROM t WHERE a = $1 AND b = $2', ['x', 7]);
    expect(affected).toBe(3);
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith('DELETE FROM t WHERE a = $1 AND b = $2', 'x', 7);
  });

  it('passes the statement text and the values separately to $queryRawUnsafe and returns the rows', async () => {
    const prisma = fakePrisma();
    const sql = createPrismaSqlClient(prisma);
    const rows = await sql.query<{ a: number }>('SELECT a FROM t WHERE b = $1', ['y']);
    expect(rows).toEqual([{ a: 1 }]);
    expect(prisma.$queryRawUnsafe).toHaveBeenCalledWith('SELECT a FROM t WHERE b = $1', 'y');
  });

  it('refuses a statement whose placeholder count does not match the values (a sign of string building)', async () => {
    const sql = createPrismaSqlClient(fakePrisma());
    await expect(sql.execute('SELECT $1, $2', ['only-one'])).rejects.toThrow(/placeholder/i);
    await expect(sql.query('SELECT 1', ['unused'])).rejects.toThrow(/placeholder/i);
  });

  it('accepts a placeholder that is used more than once (it is one value)', async () => {
    const prisma = fakePrisma();
    await createPrismaSqlClient(prisma).execute('UPDATE t SET a = $1 WHERE b = $1', ['same']);
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith('UPDATE t SET a = $1 WHERE b = $1', 'same');
  });
});
