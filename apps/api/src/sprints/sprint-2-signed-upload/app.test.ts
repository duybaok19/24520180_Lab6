import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { Signer } from '../../exercises/ex1-2-express-media/presign.js';
import { createV2App } from './app.js';
import type { PostsStore } from './postsRouter.js';

function setup(extra: { allowedOrigins?: string[] } = {}) {
  const verifyToken = vi.fn(async (token: string) => {
    if (token !== 'good') throw new Error('bad token');
    return { uid: 'user-1' };
  });
  const sign = vi.fn<Signer>(async ({ key }) => ({ url: `https://storage.example.test/${key}?sig=x`, key, expiresIn: 120 }));
  const store: PostsStore = {
    create: vi.fn(async (input) => ({ _id: 'p1', ...input, createdAt: new Date('2026-12-18T08:00:00.000Z') })),
    listLatest: vi.fn(async () => []),
    findByClientRequestId: vi.fn(async () => null),
  };
  return { app: createV2App({ verifyToken, sign, store, cdnBaseUrl: 'https://cdn.example.com', ...extra }), sign, store };
}

describe('createV2App', () => {
  it('serves the signing route and the posts routes under /api/v2', async () => {
    const { app } = setup();
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]).toString('base64');
    const signed = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer good')
      .send({ contentType: 'image/png', size: 100, head: png });
    expect(signed.status).toBe(200);
    const list = await request(app).get('/api/v2/posts');
    expect(list.status).toBe(200);
    expect(list.body).toEqual([]);
  });

  it('protects both mutations with the bearer token', async () => {
    const { app, sign, store } = setup();
    expect((await request(app).post('/api/v2/media/sign').send({})).status).toBe(401);
    expect((await request(app).post('/api/v2/posts').send({})).status).toBe(401);
    expect(sign).not.toHaveBeenCalled();
    expect(store.create).not.toHaveBeenCalled();
  });

  it('does not expose any route that serves media bytes (no GridFS style download)', async () => {
    const { app } = setup();
    expect((await request(app).get('/api/v2/media/file/abc')).status).toBe(404);
  });

  it('keeps json bodies small', async () => {
    const { app } = setup();
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer good')
      .send({ caption: 'x'.repeat(20_000), username: 'a', mediaKey: 'uploads/user-1/a.png' });
    expect(res.status).toBe(413);
  });

  describe('hardening (bonus 4)', () => {
    it('sends the security headers on every route, including 401 and 404 answers', async () => {
      const { app } = setup();
      for (const res of [await request(app).get('/api/v2/posts'), await request(app).post('/api/v2/posts').send({}), await request(app).get('/nope')]) {
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        expect(res.headers['strict-transport-security']).toContain('preload');
        expect(res.headers['content-security-policy']).toContain("default-src 'none'");
      }
    });

    it('sends no CORS headers at all when no allowlist is configured', async () => {
      const { app } = setup();
      const res = await request(app).get('/api/v2/posts').set('Origin', 'https://app.example.com');
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('applies the allowlist when configured: allowed origin passes, unknown preflight gets 403', async () => {
      const { app } = setup({ allowedOrigins: ['https://app.example.com'] });
      const ok = await request(app).get('/api/v2/posts').set('Origin', 'https://app.example.com');
      expect(ok.headers['access-control-allow-origin']).toBe('https://app.example.com');
      const bad = await request(app)
        .options('/api/v2/posts')
        .set('Origin', 'https://evil.example.net')
        .set('Access-Control-Request-Method', 'POST');
      expect(bad.status).toBe(403);
    });
  });
});
