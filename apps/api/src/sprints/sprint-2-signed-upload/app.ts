import express, { type Express } from 'express';
import { errorHandler } from '../../exercises/ex1-2-express-media/errorHandler.js';
import { createMediaRouter, type MediaRouterDeps } from '../../exercises/ex1-2-express-media/mediaRouter.js';
import { corsAllowlist } from '../../bonus/bonus4-hardening/corsAllowlist.js';
import { securityHeaders } from '../../bonus/bonus4-hardening/securityHeaders.js';
import { createPostsRouter, type PostsRouterDeps } from './postsRouter.js';

export type V2AppDeps = MediaRouterDeps &
  Pick<PostsRouterDeps, 'store' | 'cdnBaseUrl'> & {
    /** Danh sách origin được gọi API từ trình duyệt. Không đặt thì không gửi header CORS nào. */
    allowedOrigins?: string[];
  };

export function createV2App({ verifyToken, sign, store, cdnBaseUrl, allowedOrigins, rateLimiter }: V2AppDeps): Express {
  const app = express();
  app.use(securityHeaders());
  if (allowedOrigins) app.use(corsAllowlist(allowedOrigins));
  app.use(express.json({ limit: '10kb' }));
  app.use('/api/v2/media', createMediaRouter({ verifyToken, sign, ...(rateLimiter ? { rateLimiter } : {}) }));
  app.use('/api/v2/posts', createPostsRouter({ verifyToken, store, cdnBaseUrl }));
  app.use(errorHandler);
  return app;
}
