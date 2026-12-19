import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from './errorHandler.js';

function buildApp(thrower: () => Promise<unknown>) {
  const app = express();
  app.get('/boom', async () => {
    await thrower();
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  it('maps a ZodError thrown by an async handler to 400', async () => {
    const app = buildApp(async () => z.object({ a: z.string() }).parse({}));
    const res = await request(app).get('/boom');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('validation_failed');
    expect(Array.isArray(res.body.issues)).toBe(true);
    expect(res.body.issues.length).toBeGreaterThan(0);
  });

  it('maps any other error to 500 without leaking details', async () => {
    const app = buildApp(async () => {
      throw new Error('mongodb://user:pass@host failed');
    });
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'internal_error' });
    expect(JSON.stringify(res.body)).not.toContain('mongodb');
  });
});
