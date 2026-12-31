import { S3Client } from '@aws-sdk/client-s3';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import mongoose from 'mongoose';
import Pusher from 'pusher';
import { createInMemoryRateLimitStore, createSlidingWindowLimiter } from './bonus/bonus2-data-layer/rateLimit.js';
import { createS3AvatarSink } from './exercises/ex1-2-multer-avatar/avatarSink.js';
import { openMongoPostChangeStream } from './bonus/bonus2-data-layer/mongoPostChangeStream.js';
import { startPostChangeListener } from './bonus/bonus2-data-layer/postChangeStream.js';
import { createPostPublisher, readPusherConfig } from './bonus/bonus2-data-layer/pusherPublisher.js';
import { createS3Signer } from './exercises/ex1-2-express-media/presign.js';
import { createV2App } from './sprints/sprint-2-signed-upload/app.js';
import { createMongoPostsStore } from './sprints/sprint-2-signed-upload/mongoPostsStore.js';

// Giá trị thật chỉ đọc từ biến môi trường trên máy chạy server (xem .env.example).
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

async function main(): Promise<void> {
  await mongoose.connect(requireEnv('MONGODB_URI'));

  initializeApp({ credential: applicationDefault(), projectId: requireEnv('FIREBASE_PROJECT_ID') });
  const verifyToken = async (token: string) => {
    const decoded = await getAuth().verifyIdToken(token);
    return { uid: decoded.uid };
  };

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${requireEnv('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: requireEnv('R2_ACCESS_KEY_ID'),
      secretAccessKey: requireEnv('R2_SECRET_ACCESS_KEY'),
    },
  });
  const sign = createS3Signer({ client, bucket: requireEnv('R2_BUCKET') });

  const app = createV2App({
    verifyToken,
    sign,
    store: createMongoPostsStore(),
    avatarSink: createS3AvatarSink({ client, bucket: requireEnv('R2_BUCKET') }),
    cdnBaseUrl: requireEnv('CDN_BASE_URL'),
    // 20 lần xin URL ký mỗi phút cho mỗi người dùng. Kho trong bộ nhớ chỉ đúng với một tiến trình; nhiều tiến trình cần kho Redis.
    rateLimiter: createSlidingWindowLimiter({ store: createInMemoryRateLimitStore(Date.now), limit: 20, windowMs: 60_000, now: Date.now }),
    // CORS_ORIGINS: danh sách origin cách nhau bằng dấu phẩy, ví dụ https://app.example.com,http://localhost:5173
    ...(process.env.CORS_ORIGINS ? { allowedOrigins: process.env.CORS_ORIGINS.split(',').map((o) => o.trim()) } : {}),
  });
  // Bài mới trong MongoDB (change stream) -> kênh Pusher "posts". Chỉ bật khi POST_CHANGE_STREAM=1 và chỉ chạy trên một phiên bản server.
  const listener =
    process.env.POST_CHANGE_STREAM === '1'
      ? (() => {
          const pusher = new Pusher({ ...readPusherConfig(process.env), useTLS: true });
          return startPostChangeListener({
            open: openMongoPostChangeStream,
            publish: createPostPublisher(pusher),
            cdnBaseUrl: requireEnv('CDN_BASE_URL'),
            // Chỉ ghi mã và tên lỗi, không ghi nội dung bài hay thông điệp của driver.
            onIssue: (issue) => console.warn(`post change stream: ${issue.code}${'name' in issue ? ` (${issue.name})` : ''}`),
          });
        })()
      : null;

  const port = Number(process.env.PORT ?? 3000);
  const server = app.listen(port, () => {
    console.log(`API listening on port ${port}`);
  });

  const shutdown = (): void => {
    void (async () => {
      await listener?.stop();
      server.close();
      await mongoose.disconnect();
    })();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Server failed to start');
  process.exit(1);
});
