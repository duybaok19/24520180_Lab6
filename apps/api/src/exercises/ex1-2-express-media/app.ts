import express, { type Express } from 'express';
import { errorHandler } from './errorHandler.js';
import { createMediaRouter, type MediaRouterDeps } from './mediaRouter.js';

export type AppDeps = MediaRouterDeps;

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.use('/api/v2/media', createMediaRouter(deps));
  app.use(errorHandler);
  return app;
}
