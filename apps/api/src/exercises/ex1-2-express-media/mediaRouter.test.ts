import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import type { Signer } from './presign.js';

function setup() {
  const verifyToken = vi.fn(async (token: string) => {
    if (token !== 'good') throw new Error('bad token');
    return { uid: 'user-1' };
  });
  const sign = vi.fn<Signer>(async ({ key }) => ({ url: `https://storage.example.test/${key}?sig=x`, key, expiresIn: 120 }));
  const app = createApp({ verifyToken, sign });
  return { app, verifyToken, sign };
}

const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]).toString('base64');
const htmlHead = Buffer.from('<html><script>').toString('base64');
const validBody = { contentType: 'image/png', size: 2048, head: pngHead };

describe('POST /api/v2/media/sign', () => {
  it('returns 401 without a token and never signs', async () => {
    const { app, sign } = setup();
    const res = await request(app).post('/api/v2/media/sign').send(validBody);
    expect(res.status).toBe(401);
    expect(sign).not.toHaveBeenCalled();
  });

  it('returns 401 with a bad token', async () => {
    const { app, sign } = setup();
    const res = await request(app).post('/api/v2/media/sign').set('Authorization', 'Bearer nope').send(validBody);
    expect(res.status).toBe(401);
    expect(sign).not.toHaveBeenCalled();
  });

  it('returns 400 for a content type that is not allowed', async () => {
    const { app, sign } = setup();
    const res = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer good')
      .send({ contentType: 'text/html', size: 100, head: pngHead });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('validation_failed');
    expect(sign).not.toHaveBeenCalled();
  });

  it('returns 400 for a file larger than 5 MB', async () => {
    const { app, sign } = setup();
    const res = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer good')
      .send({ contentType: 'image/png', size: 5 * 1024 * 1024 + 1, head: pngHead });
    expect(res.status).toBe(400);
    expect(sign).not.toHaveBeenCalled();
  });

  it('returns 400 content_mismatch when the file bytes are not the declared type', async () => {
    const { app, sign } = setup();
    const res = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer good')
      .send({ ...validBody, head: htmlHead });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('content_mismatch');
    expect(sign).not.toHaveBeenCalled();
  });

  it('returns 400 content_mismatch when a jpeg is declared as png', async () => {
    const { app, sign } = setup();
    const jpegHead = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]).toString('base64');
    const res = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer good')
      .send({ ...validBody, head: jpegHead });
    expect(res.status).toBe(400);
    expect(sign).not.toHaveBeenCalled();
  });

  it('returns 400 when the body is missing', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/v2/media/sign').set('Authorization', 'Bearer good');
    expect(res.status).toBe(400);
  });

  it('returns 200 with url, key and expiry for a valid request', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/v2/media/sign').set('Authorization', 'Bearer good').send(validBody);
    expect(res.status).toBe(200);
    expect(res.body.expiresIn).toBe(120);
    expect(res.body.url).toContain(res.body.key);
  });

  it('puts the key under the folder of the uid from the token', async () => {
    const { app, sign } = setup();
    await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer good')
      .send({ ...validBody, uid: 'attacker', key: 'uploads/attacker/x.png' });
    const input = sign.mock.calls[0]?.[0];
    expect(input?.key).toMatch(/^uploads\/user-1\/.+\.png$/);
    expect(input?.contentType).toBe('image/png');
    expect(input?.size).toBe(2048);
  });

  it('turns a signer failure into 500 without leaking the message', async () => {
    const verifyToken = vi.fn(async () => ({ uid: 'user-1' }));
    const sign = vi.fn<Signer>(async () => {
      throw new Error('R2 secret leaked here');
    });
    const res = await request(createApp({ verifyToken, sign }))
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer good')
      .send(validBody);
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});
