import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { requireAuth } from './requireAuth.js';

function buildApp(verifyToken: (token: string) => Promise<{ uid: string }>) {
  const app = express();
  app.get('/private', requireAuth(verifyToken), (_req, res) => {
    res.json({ uid: res.locals.uid });
  });
  return app;
}

describe('requireAuth', () => {
  it('returns 401 when the Authorization header is missing', async () => {
    const verifyToken = vi.fn();
    const res = await request(buildApp(verifyToken)).get('/private');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'unauthorized' });
    expect(verifyToken).not.toHaveBeenCalled();
  });

  it('returns 401 when the scheme is not Bearer', async () => {
    const verifyToken = vi.fn();
    const res = await request(buildApp(verifyToken)).get('/private').set('Authorization', 'Basic abc');
    expect(res.status).toBe(401);
    expect(verifyToken).not.toHaveBeenCalled();
  });

  it('returns 401 when the token is empty', async () => {
    const verifyToken = vi.fn();
    const res = await request(buildApp(verifyToken)).get('/private').set('Authorization', 'Bearer ');
    expect(res.status).toBe(401);
    expect(verifyToken).not.toHaveBeenCalled();
  });

  it('returns 401 and hides the reason when verification fails', async () => {
    const verifyToken = vi.fn().mockRejectedValue(new Error('secret internal detail'));
    const res = await request(buildApp(verifyToken)).get('/private').set('Authorization', 'Bearer bad');
    expect(res.status).toBe(401);
    expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
  });

  it('puts the uid in res.locals and continues on success', async () => {
    const verifyToken = vi.fn().mockResolvedValue({ uid: 'user-1' });
    const res = await request(buildApp(verifyToken)).get('/private').set('Authorization', 'Bearer good');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ uid: 'user-1' });
    expect(verifyToken).toHaveBeenCalledWith('good');
  });
});
