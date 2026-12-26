import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { securityHeaders } from './securityHeaders.js';

function makeApp() {
  const app = express();
  app.use(securityHeaders());
  app.get('/ping', (_req, res) => {
    res.json({ ok: true });
  });
  return app;
}

describe('securityHeaders', () => {
  it('forbids loading anything and framing: the API only returns JSON', async () => {
    const res = await request(makeApp()).get('/ping');
    const csp = String(res.headers['content-security-policy']);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("form-action 'none'");
  });

  it('enforces HSTS for two years with subdomains and preload', async () => {
    const res = await request(makeApp()).get('/ping');
    expect(res.headers['strict-transport-security']).toBe('max-age=63072000; includeSubDomains; preload');
  });

  it('turns off content sniffing and referrer leaks', async () => {
    const res = await request(makeApp()).get('/ping');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['cross-origin-resource-policy']).toBe('same-site');
  });

  it('does not advertise Express', async () => {
    const res = await request(makeApp()).get('/ping');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('also protects error and 404 responses', async () => {
    const res = await request(makeApp()).get('/missing');
    expect(res.status).toBe(404);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });
});
