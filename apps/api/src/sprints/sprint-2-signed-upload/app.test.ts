import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { Signer } from '../../exercises/ex1-2-express-media/presign.js';
import { createInMemoryRateLimitStore, createSlidingWindowLimiter } from '../../bonus/bonus2-data-layer/rateLimit.js';
import { createV2App } from './app.js';
import type { PostsStore } from './postsRouter.js';

function setup(extra: Partial<Pick<Parameters<typeof createV2App>[0], 'allowedOrigins' | 'rateLimiter' | 'avatarSink'>> = {}) {
  const verifyToken = vi.fn(async (token: string) => {
    if (token === 'other') return { uid: 'user-2' };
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

  describe('rate limit on the signing route (bonus 2)', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]).toString('base64');
    const makeLimiter = (limit: number) =>
      createSlidingWindowLimiter({ store: createInMemoryRateLimitStore(() => 0), limit, windowMs: 60_000, now: () => 0 });
    const sign = (app: ReturnType<typeof setup>['app'], token = 'good') =>
      request(app)
        .post('/api/v2/media/sign')
        .set('Authorization', `Bearer ${token}`)
        .send({ contentType: 'image/png', size: 100, head: png });

    it('answers 429 with Retry-After after the limit, without calling the signer again', async () => {
      const { app, sign: signer } = setup({ rateLimiter: makeLimiter(2) });
      expect((await sign(app)).status).toBe(200);
      expect((await sign(app)).status).toBe(200);
      const blocked = await sign(app);
      expect(blocked.status).toBe(429);
      expect(blocked.body).toEqual({ error: 'rate_limited' });
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThanOrEqual(1);
      expect(signer).toHaveBeenCalledTimes(2);
    });

    it('counts each signed-in user separately', async () => {
      const { app } = setup({ rateLimiter: makeLimiter(1) });
      expect((await sign(app, 'good')).status).toBe(200);
      expect((await sign(app, 'good')).status).toBe(429);
      expect((await sign(app, 'other')).status).toBe(200);
    });

    it('does not spend the quota of requests that fail authentication', async () => {
      const { app } = setup({ rateLimiter: makeLimiter(1) });
      for (let i = 0; i < 3; i += 1) expect((await request(app).post('/api/v2/media/sign').send({})).status).toBe(401);
      expect((await sign(app)).status).toBe(200);
    });

    it('does not limit the posts routes', async () => {
      const { app } = setup({ rateLimiter: makeLimiter(1) });
      for (let i = 0; i < 3; i += 1) expect((await request(app).get('/api/v2/posts')).status).toBe(200);
    });

    it('has no limit at all when no limiter is configured, and nothing is logged', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const { app } = setup();
      for (let i = 0; i < 3; i += 1) expect((await sign(app)).status).toBe(200);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });
  });

  describe('avatar route (Multer)', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const avatarSink = () => ({ save: vi.fn(async ({ uid }: { uid: string }) => `avatars/${uid}/a.png`) });

    it('is mounted at POST /api/v2/users/me/avatar when a sink is configured', async () => {
      const sink = avatarSink();
      const { app } = setup({ avatarSink: sink });
      const res = await request(app)
        .post('/api/v2/users/me/avatar')
        .set('Authorization', 'Bearer good')
        .attach('avatar', png, { filename: 'me.png', contentType: 'image/png' });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ avatarUrl: 'https://cdn.example.com/avatars/user-1/a.png' });
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('does not exist when no sink is configured', async () => {
      const { app } = setup();
      const res = await request(app)
        .post('/api/v2/users/me/avatar')
        .set('Authorization', 'Bearer good')
        .attach('avatar', png, { filename: 'me.png', contentType: 'image/png' });
      expect(res.status).toBe(404);
    });

    it('answers a storage failure with the app error handler (json, no details)', async () => {
      const { app } = setup({
        avatarSink: {
          save: async () => {
            throw new Error('bucket secret-name exploded');
          },
        },
      });
      const res = await request(app)
        .post('/api/v2/users/me/avatar')
        .set('Authorization', 'Bearer good')
        .attach('avatar', png, { filename: 'me.png', contentType: 'image/png' });
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'internal_error' });
    });

    it('requires the bearer token', async () => {
      const sink = avatarSink();
      const { app } = setup({ avatarSink: sink });
      const res = await request(app).post('/api/v2/users/me/avatar').attach('avatar', png, { filename: 'me.png', contentType: 'image/png' });
      expect(res.status).toBe(401);
      expect(sink.save).not.toHaveBeenCalled();
    });
  });
});
