import { Router } from 'express';
import { buildObjectKey, type Signer } from './presign.js';
import { requireAuth, type VerifyToken } from './requireAuth.js';
import { signRequestSchema } from './signRequestSchema.js';

export type MediaRouterDeps = { verifyToken: VerifyToken; sign: Signer };

export function createMediaRouter({ verifyToken, sign }: MediaRouterDeps): Router {
  const router = Router();

  router.post('/sign', requireAuth(verifyToken), async (req, res) => {
    const { contentType, size } = signRequestSchema.parse(req.body ?? {});
    const uid = String(res.locals.uid);
    const key = buildObjectKey(uid, contentType);
    res.json(await sign({ key, contentType, size }));
  });

  return router;
}
