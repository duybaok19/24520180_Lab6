import express, { type Express } from 'express';
import { errorHandler } from '../../exercises/ex1-2-express-media/errorHandler.js';
import { createMediaRouter, type MediaRouterDeps } from '../../exercises/ex1-2-express-media/mediaRouter.js';
import { createPostsRouter, type PostsRouterDeps } from './postsRouter.js';

export type V2AppDeps = MediaRouterDeps & Pick<PostsRouterDeps, 'store' | 'cdnBaseUrl'>;

export function createV2App({ verifyToken, sign, store, cdnBaseUrl }: V2AppDeps): Express {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.use('/api/v2/media', createMediaRouter({ verifyToken, sign }));
  app.use('/api/v2/posts', createPostsRouter({ verifyToken, store, cdnBaseUrl }));
  app.use(errorHandler);
  return app;
}
