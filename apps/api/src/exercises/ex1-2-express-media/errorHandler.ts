import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'validation_failed', issues: err.issues });
    return;
  }
  // Lỗi của body parser (JSON hỏng, body quá lớn) mang sẵn mã 4xx; chỉ tin mã nằm trong khoảng 400-499.
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && Number.isInteger(status) && status >= 400 && status < 500) {
    res.status(status).json({ error: 'bad_request' });
    return;
  }
  res.status(500).json({ error: 'internal_error' });
}
