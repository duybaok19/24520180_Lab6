import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../ex1-2-express-media/errorHandler.js';
import { AVATAR_MAX_BYTES, avatarFileFilter, createAvatarRouter, type AvatarSink } from './avatarRouter.js';

const URL_PATH = '/api/v2/users/me/avatar';
const CDN = 'https://cdn.example.test';

function image(kind: 'png' | 'jpeg' | 'webp', size = 64): Buffer {
  const out = Buffer.alloc(size);
  if (kind === 'png') Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(out);
  if (kind === 'jpeg') Buffer.from([0xff, 0xd8, 0xff, 0xe0]).copy(out);
  if (kind === 'webp') {
    Buffer.from('RIFF').copy(out, 0);
    Buffer.from('WEBP').copy(out, 8);
  }
  return out;
}

function setup(save?: AvatarSink['save'], cdnBaseUrl = CDN) {
  const sink = { save: vi.fn<AvatarSink['save']>(save ?? (async ({ uid }) => `avatars/${uid}/fixed.png`)) };
  const verifyToken = vi.fn(async (token: string) => {
    if (token !== 'good') throw new Error('bad token');
    return { uid: 'user-1' };
  });
  const app = express();
  app.use(URL_PATH, createAvatarRouter({ verifyToken, sink, cdnBaseUrl }));
  app.use(errorHandler);
  return { app, sink };
}

const auth = { Authorization: 'Bearer good' };

describe('POST /api/v2/users/me/avatar', () => {
  it('uploads a PNG: 201, the sink gets the uid from the token and the exact bytes, the URL points at the CDN', async () => {
    const { app, sink } = setup();
    const bytes = image('png', 300);
    const res = await request(app).post(URL_PATH).set(auth).attach('avatar', bytes, { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ avatarUrl: `${CDN}/avatars/user-1/fixed.png` });
    expect(sink.save).toHaveBeenCalledTimes(1);
    const call = sink.save.mock.calls[0]?.[0];
    expect(call?.uid).toBe('user-1');
    expect(call?.contentType).toBe('image/png');
    expect(Buffer.compare(Buffer.from(call?.bytes ?? []), bytes)).toBe(0);
  });

  it.each([
    ['jpeg', 'image/jpeg'],
    ['webp', 'image/webp'],
  ] as const)('accepts a real %s', async (kind, contentType) => {
    const { app, sink } = setup();
    const res = await request(app).post(URL_PATH).set(auth).attach('avatar', image(kind), { filename: `me.${kind}`, contentType });
    expect(res.status).toBe(201);
    expect(sink.save.mock.calls[0]?.[0].contentType).toBe(contentType);
  });

  it('does not produce a double slash when the CDN base URL ends with slashes', async () => {
    const { app } = setup(undefined, `${CDN}//`);
    const res = await request(app).post(URL_PATH).set(auth).attach('avatar', image('png'), { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ avatarUrl: `${CDN}/avatars/user-1/fixed.png` });
  });

  it('ignores a uid sent by the client (the field is also rejected)', async () => {
    const { app, sink } = setup();
    const res = await request(app)
      .post(URL_PATH)
      .set(auth)
      .field('uid', 'someone-else')
      .attach('avatar', image('png'), { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid_upload' });
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('returns 401 without a token and never saves', async () => {
    const { app, sink } = setup();
    const res = await request(app).post(URL_PATH).attach('avatar', image('png'), { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'unauthorized' });
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('checks the token before Multer sees the body: bodies Multer would reject still get 401', async () => {
    // Dùng thân nhỏ: server trả lời sớm với thân lớn có thể làm client gặp ECONNRESET tùy hệ điều hành (macOS), nên test không phụ thuộc vào đó.
    const { app, sink } = setup();
    const wrongType = await request(app).post(URL_PATH).attach('avatar', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(wrongType.status).toBe(401);
    const wrongField = await request(app).post(URL_PATH).attach('photo', image('png'), { filename: 'me.png', contentType: 'image/png' });
    expect(wrongField.status).toBe(401);
    const extraField = await request(app)
      .post(URL_PATH)
      .field('uid', 'someone-else')
      .attach('avatar', image('png'), { filename: 'me.png', contentType: 'image/png' });
    expect(extraField.status).toBe(401);
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('returns 401 for a bad token', async () => {
    const { app, sink } = setup();
    const res = await request(app)
      .post(URL_PATH)
      .set('Authorization', 'Bearer nope')
      .attach('avatar', image('png'), { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(401);
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('rejects a MIME type that is not jpeg, png or webp with invalid_file_type', async () => {
    const { app, sink } = setup();
    const res = await request(app).post(URL_PATH).set(auth).attach('avatar', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid_file_type' });
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('rejects an executable that claims to be a PNG (magic bytes do not match)', async () => {
    const { app, sink } = setup();
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(100)]);
    const res = await request(app).post(URL_PATH).set(auth).attach('avatar', exe, { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content_mismatch' });
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('rejects a real PNG that is declared as JPEG', async () => {
    const { app, sink } = setup();
    const res = await request(app).post(URL_PATH).set(auth).attach('avatar', image('png'), { filename: 'me.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content_mismatch' });
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('accepts a file of exactly the size limit and rejects one byte more with 413', async () => {
    const ok = setup();
    const atLimit = await request(ok.app)
      .post(URL_PATH)
      .set(auth)
      .attach('avatar', image('png', AVATAR_MAX_BYTES), { filename: 'me.png', contentType: 'image/png' });
    expect(atLimit.status).toBe(201);

    const big = setup();
    const over = await request(big.app)
      .post(URL_PATH)
      .set(auth)
      .attach('avatar', image('png', AVATAR_MAX_BYTES + 1), { filename: 'me.png', contentType: 'image/png' });
    expect(over.status).toBe(413);
    expect(over.body).toEqual({ error: 'file_too_large' });
    expect(big.sink.save).not.toHaveBeenCalled();
  });

  it('keeps the limit at 2 MiB (well under the 5 MB ceiling of the course)', () => {
    expect(AVATAR_MAX_BYTES).toBe(2 * 1024 * 1024);
  });

  it('returns 400 file_required when no file is sent, including a JSON request', async () => {
    const { app, sink } = setup();
    const json = await request(app).post(URL_PATH).set(auth).send({ avatar: 'x' });
    expect(json.status).toBe(400);
    expect(json.body).toEqual({ error: 'file_required' });
    const empty = await request(app).post(URL_PATH).set(auth).field('ignored', '');
    expect(empty.status).toBe(400);
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('rejects a file under the wrong field name', async () => {
    const { app, sink } = setup();
    const res = await request(app).post(URL_PATH).set(auth).attach('photo', image('png'), { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid_upload' });
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('rejects two files', async () => {
    const { app, sink } = setup();
    const res = await request(app)
      .post(URL_PATH)
      .set(auth)
      .attach('avatar', image('png'), { filename: 'a.png', contentType: 'image/png' })
      .attach('avatar', image('png'), { filename: 'b.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid_upload' });
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('answers a broken multipart body with 400 invalid_upload and no details', async () => {
    const { app, sink } = setup();
    const res = await request(app)
      .post(URL_PATH)
      .set(auth)
      .set('Content-Type', 'multipart/form-data; boundary=xyz')
      .send('--xyz\r\nContent-Disposition: form-data; name="avatar"; filename="a.png"\r\n');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid_upload' });
    expect(sink.save).not.toHaveBeenCalled();
  });

  it('hides storage failures behind a generic 500', async () => {
    const { app } = setup(async () => {
      throw new Error('bucket secret-bucket-name exploded');
    });
    const res = await request(app).post(URL_PATH).set(auth).attach('avatar', image('png'), { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret-bucket-name');
  });
});

describe('avatarFileFilter', () => {
  function run(mimetype: string) {
    const cb = vi.fn();
    avatarFileFilter({} as express.Request, { mimetype } as Express.Multer.File, cb);
    return cb;
  }

  it('answers synchronously, before it returns', () => {
    expect(run('image/png')).toHaveBeenCalledTimes(1);
    expect(run('text/html')).toHaveBeenCalledTimes(1);
  });

  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (mimetype) => {
    expect(run(mimetype)).toHaveBeenCalledWith(null, true);
  });

  it.each(['image/gif', 'image/svg+xml', 'application/octet-stream', 'text/html', 'IMAGE/PNG', ''])('rejects %j', (mimetype) => {
    const cb = run(mimetype);
    expect(cb.mock.calls[0]?.[0]).toBeInstanceOf(Error);
    expect(cb.mock.calls[0]?.[1]).toBeUndefined();
  });
});
