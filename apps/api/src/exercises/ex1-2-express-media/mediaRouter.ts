import { Router } from 'express';
import { rateLimit, type SlidingWindowLimiter } from '../../bonus/bonus2-data-layer/rateLimit.js';
import { sniffImageType } from '../../sprints/sprint-2-signed-upload/sniffImageType.js';
import { buildObjectKey, type Signer } from './presign.js';
import { requireAuth, type VerifyToken } from './requireAuth.js';
import { signRequestSchema } from './signRequestSchema.js';

export type MediaRouterDeps = {
  verifyToken: VerifyToken;
  sign: Signer;
  /** Có thì mỗi người dùng đã xác thực bị giới hạn số lần xin URL ký. */
  rateLimiter?: SlidingWindowLimiter;
};

export function createMediaRouter({ verifyToken, sign, rateLimiter }: MediaRouterDeps): Router {
  const router = Router();
  // Đặt sau requireAuth để khóa theo uid và để yêu cầu chưa xác thực không tiêu hao hạn mức của ai.
  const limit = rateLimiter ? [rateLimit({ limiter: rateLimiter, keyOf: (_req, res) => `sign:${String(res.locals.uid)}` })] : [];

  router.post('/sign', requireAuth(verifyToken), ...limit, async (req, res) => {
    const { contentType, size, head } = signRequestSchema.parse(req.body ?? {});
    if (sniffImageType(Buffer.from(head, 'base64')) !== contentType) {
      res.status(400).json({ error: 'content_mismatch' });
      return;
    }
    const uid = String(res.locals.uid);
    const key = buildObjectKey(uid, contentType);
    res.json(await sign({ key, contentType, size }));
  });

  return router;
}
