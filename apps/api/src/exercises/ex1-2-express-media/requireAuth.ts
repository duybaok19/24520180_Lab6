import type { NextFunction, Request, Response } from 'express';

export type VerifyToken = (token: string) => Promise<{ uid: string }>;

export function requireAuth(verifyToken: VerifyToken) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const header = req.header('Authorization') ?? '';
    const match = /^Bearer (.+)$/.exec(header);
    const token = match?.[1]?.trim();
    if (!token) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    try {
      const { uid } = await verifyToken(token);
      res.locals.uid = uid;
    } catch {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    next();
  };
}
