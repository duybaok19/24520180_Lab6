import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createInMemoryRateLimitStore, createSlidingWindowLimiter, rateLimit, type RateLimitStore } from './rateLimit.js';

function clock(start = 0) {
  let now = start;
  return {
    now: () => now,
    set: (value: number) => {
      now = value;
    },
  };
}

describe('createInMemoryRateLimitStore', () => {
  it('counts per key and sets the expiry only when the key is created', async () => {
    const time = clock(0);
    const store = createInMemoryRateLimitStore(time.now);
    expect(await store.incr('a', 1000)).toBe(1);
    time.set(900);
    expect(await store.incr('a', 1000)).toBe(2);
    expect(await store.incr('b', 1000)).toBe(1);
    time.set(1000);
    // Hạn tính từ lúc tạo (không được gia hạn bởi lần tăng thứ hai) nên khóa "a" đã hết hạn.
    expect(await store.incr('a', 1000)).toBe(1);
    expect(await store.get('b')).toBe(1);
  });

  it('get returns 0 for unknown or expired keys and never creates them', async () => {
    const time = clock(0);
    const store = createInMemoryRateLimitStore(time.now);
    expect(await store.get('nope')).toBe(0);
    await store.incr('x', 100);
    time.set(100);
    expect(await store.get('x')).toBe(0);
  });

  it('is atomic for concurrent callers (no lost increments)', async () => {
    const store = createInMemoryRateLimitStore(() => 0);
    const results = await Promise.all(Array.from({ length: 20 }, () => store.incr('k', 1000)));
    expect([...results].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});

describe('createSlidingWindowLimiter', () => {
  function setup(limit = 3, windowMs = 1000) {
    const time = clock(0);
    const store = createInMemoryRateLimitStore(time.now);
    const limiter = createSlidingWindowLimiter({ store, limit, windowMs, now: time.now });
    return { time, store, limiter };
  }

  it('allows up to the limit inside one window and then blocks, reporting what is left', async () => {
    const { limiter } = setup();
    const outcomes = [];
    for (let i = 0; i < 4; i += 1) outcomes.push(await limiter.check('u'));
    expect(outcomes.map((o) => o.allowed)).toEqual([true, true, true, false]);
    expect(outcomes.map((o) => o.remaining)).toEqual([2, 1, 0, 0]);
  });

  it('keeps counting the previous window with a fading weight (sliding, not a fixed window)', async () => {
    const { limiter, time } = setup();
    for (let i = 0; i < 3; i += 1) await limiter.check('u');
    time.set(1500);
    // Nửa cửa sổ trước còn tính 3 * 0.5 = 1.5; yêu cầu này là 1 => 2.5 <= 3 nên được phép.
    const inside = await limiter.check('u');
    expect(inside.allowed).toBe(true);
    // Ước lượng 2.5 trên hạn mức 3: còn 0,5 lượt nên làm tròn xuống thành 0, không thành 1.
    expect(inside.remaining).toBe(0);
    // Yêu cầu tiếp theo: 1.5 + 2 = 3.5 > 3 nên bị chặn. Cửa sổ cố định sẽ cho phép thêm 2 yêu cầu ở đây.
    expect((await limiter.check('u')).allowed).toBe(false);
  });

  it('recovers after two quiet windows', async () => {
    const { limiter, time } = setup();
    for (let i = 0; i < 5; i += 1) await limiter.check('u');
    time.set(2000);
    expect((await limiter.check('u')).allowed).toBe(true);
  });

  it('tells the caller to retry at the next window boundary, at least one second away', async () => {
    const { limiter, time } = setup(1, 10_000);
    await limiter.check('u');
    time.set(2500);
    const blocked = await limiter.check('u');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(8);
    time.set(9999);
    expect((await limiter.check('u')).retryAfterSeconds).toBe(1);
  });

  it('limits every key on its own', async () => {
    const { limiter } = setup(1);
    expect((await limiter.check('a')).allowed).toBe(true);
    expect((await limiter.check('a')).allowed).toBe(false);
    expect((await limiter.check('b')).allowed).toBe(true);
  });

  it('rejects a limit or window that is not a positive integer', () => {
    const store = createInMemoryRateLimitStore(() => 0);
    expect(() => createSlidingWindowLimiter({ store, limit: 0, windowMs: 1000, now: () => 0 })).toThrow();
    expect(() => createSlidingWindowLimiter({ store, limit: 1.5, windowMs: 1000, now: () => 0 })).toThrow();
    expect(() => createSlidingWindowLimiter({ store, limit: 1, windowMs: 0, now: () => 0 })).toThrow();
    expect(() => createSlidingWindowLimiter({ store, limit: 1, windowMs: 1.5, now: () => 0 })).toThrow();
  });
});

describe('rateLimit middleware', () => {
  function makeApp(store?: RateLimitStore) {
    const time = clock(0);
    const realStore = store ?? createInMemoryRateLimitStore(time.now);
    const limiter = createSlidingWindowLimiter({ store: realStore, limit: 2, windowMs: 60_000, now: time.now });
    const app = express();
    app.use(rateLimit({ limiter, keyOf: (req) => String(req.header('x-user') ?? 'anon') }));
    app.get('/ping', (_req, res) => {
      res.json({ ok: true });
    });
    return { app, time };
  }

  it('lets requests through under the limit', async () => {
    const { app } = makeApp();
    await request(app).get('/ping').set('x-user', 'u1').expect(200);
    await request(app).get('/ping').set('x-user', 'u1').expect(200);
  });

  it('answers 429 with Retry-After and a JSON error once the limit is hit, per user', async () => {
    const { app } = makeApp();
    await request(app).get('/ping').set('x-user', 'u1');
    await request(app).get('/ping').set('x-user', 'u1');
    const blocked = await request(app).get('/ping').set('x-user', 'u1').expect(429);
    expect(blocked.body).toEqual({ error: 'rate_limited' });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    await request(app).get('/ping').set('x-user', 'u2').expect(200);
  });

  it('fails open (lets the request through) when the store is down, and logs it', async () => {
    const broken: RateLimitStore = {
      incr: () => Promise.reject(new Error('redis down')),
      get: () => Promise.reject(new Error('redis down')),
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { app } = makeApp(broken);
    await request(app).get('/ping').expect(200);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('rate limiter unavailable');
    warn.mockRestore();
  });
});
