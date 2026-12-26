import { defineConfig } from 'prisma/config';

// Địa chỉ PostgreSQL chỉ đọc từ biến môi trường DATABASE_URL (đặt trong .env cục bộ, không commit).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
