import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { corsAllowlist } from './corsAllowlist.js';

const allowed = 'https://app.example.com';

function makeApp(origins: string[] = [allowed, 'http://localhost:5173']) {
  const app = express();
  app.use(corsAllowlist(origins));
  app.get('/ping', (_req, res) => {
    res.json({ ok: true });
  });
  return app;
}

describe('corsAllowlist', () => {
  it('reflects an allowed origin and tells caches the answer depends on Origin', async () => {
    const res = await request(makeApp()).get('/ping').set('Origin', allowed);
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(allowed);
    expect(res.headers['vary']).toContain('Origin');
  });

  it('never answers with a wildcard and never allows credentials', async () => {
    const res = await request(makeApp()).get('/ping').set('Origin', allowed);
    expect(res.headers['access-control-allow-origin']).not.toBe('*');
    expect(res.headers['access-control-allow-credentials']).toBeUndefined();
  });

  it('sends no CORS headers to an origin that is not on the list', async () => {
    const res = await request(makeApp()).get('/ping').set('Origin', 'https://evil.example.net');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it.each([
    'https://app.example.com.evil.net',
    'https://evil-app.example.com',
    'http://app.example.com',
    'https://app.example.com:8443',
    'https://APP.example.com.',
    'null',
  ])('rejects the look-alike origin %s', async (origin) => {
    const res = await request(makeApp()).get('/ping').set('Origin', origin);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers a preflight from an allowed origin with 204 and the allowed methods and headers', async () => {
    const res = await request(makeApp())
      .options('/ping')
      .set('Origin', allowed)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(allowed);
    expect(res.headers['access-control-allow-methods']).toBe('GET, POST, OPTIONS');
    expect(res.headers['access-control-allow-headers']).toBe('Authorization, Content-Type');
    expect(res.headers['access-control-max-age']).toBe('600');
  });

  it('rejects a preflight from an unknown origin with 403', async () => {
    const res = await request(makeApp())
      .options('/ping')
      .set('Origin', 'https://evil.example.net')
      .set('Access-Control-Request-Method', 'POST');
    expect(res.status).toBe(403);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('lets requests without an Origin header through (curl, server to server)', async () => {
    const res = await request(makeApp()).get('/ping');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it.each(['*', 'https://app.example.com/', 'app.example.com', 'https://app.example.com/path', ''])(
    'refuses to start with the invalid allowlist entry %j',
    (entry) => {
      expect(() => corsAllowlist([entry])).toThrow();
    },
  );

  it('refuses an empty allowlist rather than silently blocking everything', () => {
    expect(() => corsAllowlist([])).toThrow();
  });
});
