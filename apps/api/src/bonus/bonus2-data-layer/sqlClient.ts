/** Phần nhỏ nhất của Prisma Client mà tầng dữ liệu cần; test dùng bản giả, server dùng PrismaClient thật. */
export interface PrismaRaw {
  $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>;
  $queryRawUnsafe<T = unknown>(query: string, ...values: unknown[]): Promise<T>;
}

/** Câu SQL dùng chỗ giữ `$1, $2, ...`; giá trị luôn đi riêng. Không bao giờ nối chuỗi từ dữ liệu người dùng. */
export interface SqlClient {
  execute(text: string, values: readonly unknown[]): Promise<number>;
  query<T>(text: string, values: readonly unknown[]): Promise<T[]>;
}

function assertPlaceholdersMatch(text: string, values: readonly unknown[]): void {
  const indexes = [...text.matchAll(/\$(\d+)/g)].map((match) => Number(match[1]));
  const expected = indexes.length === 0 ? 0 : Math.max(...indexes);
  if (expected !== values.length) {
    throw new Error(`SQL placeholder count (${expected}) does not match the number of values (${values.length})`);
  }
}

export function createPrismaSqlClient(prisma: PrismaRaw): SqlClient {
  return {
    async execute(text, values) {
      assertPlaceholdersMatch(text, values);
      return await prisma.$executeRawUnsafe(text, ...values);
    },
    async query<T>(text: string, values: readonly unknown[]) {
      assertPlaceholdersMatch(text, values);
      return prisma.$queryRawUnsafe<T[]>(text, ...values);
    },
  };
}
