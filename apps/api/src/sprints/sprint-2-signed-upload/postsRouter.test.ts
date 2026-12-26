import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../../exercises/ex1-2-express-media/errorHandler.js';
import { createPostsRouter, type PostsStore, type StoredPost } from './postsRouter.js';

function makeStored(id: string, overrides: Partial<StoredPost> = {}): StoredPost {
  return {
    _id: id,
    authorUid: 'user-1',
    username: 'binh',
    caption: `Bài ${id}`,
    mediaKey: `uploads/user-1/${id}.png`,
    createdAt: new Date('2026-12-18T08:00:00.000Z'),
    ...overrides,
  };
}

function setup(stored: StoredPost[] = []) {
  const verifyToken = vi.fn(async (token: string) => {
    if (token !== 'good') throw new Error('bad token');
    return { uid: 'user-1' };
  });
  const store: PostsStore = {
    create: vi.fn(async (input) => makeStored('new', { ...input })),
    listLatest: vi.fn(async () => stored),
  };
  const app = express();
  app.use(express.json());
  app.use('/api/v2/posts', createPostsRouter({ verifyToken, store, cdnBaseUrl: 'https://cdn.example.com/' }));
  app.use(errorHandler);
  return { app, store };
}

const validBody = { caption: 'Ảnh chụp màn hình', username: 'binh', mediaKey: 'uploads/user-1/abc.png' };

describe('POST /api/v2/posts', () => {
  it('returns 401 without a token and stores nothing', async () => {
    const { app, store } = setup();
    const res = await request(app).post('/api/v2/posts').send(validBody);
    expect(res.status).toBe(401);
    expect(store.create).not.toHaveBeenCalled();
  });

  it('returns 400 for an empty caption, a long caption or a missing username', async () => {
    const { app, store } = setup();
    for (const body of [
      { ...validBody, caption: '   ' },
      { ...validBody, caption: 'x'.repeat(501) },
      { ...validBody, username: '' },
    ]) {
      const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer good').send(body);
      expect(res.status).toBe(400);
    }
    expect(store.create).not.toHaveBeenCalled();
  });

  it('returns 400 when the media key is in another user folder or tries to escape', async () => {
    const { app, store } = setup();
    for (const mediaKey of ['uploads/user-2/abc.png', 'uploads/user-1/../user-2/abc.png', 'abc.png', 'uploads/user-1/']) {
      const res = await request(app)
        .post('/api/v2/posts')
        .set('Authorization', 'Bearer good')
        .send({ ...validBody, mediaKey });
      expect(res.status).toBe(400);
    }
    expect(store.create).not.toHaveBeenCalled();
  });

  it('takes authorUid from the token even if the body claims another one', async () => {
    const { app, store } = setup();
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer good')
      .send({ ...validBody, authorUid: 'attacker' });
    expect(res.status).toBe(201);
    expect(store.create).toHaveBeenCalledWith({
      authorUid: 'user-1',
      username: 'binh',
      caption: 'Ảnh chụp màn hình',
      mediaKey: 'uploads/user-1/abc.png',
    });
  });

  it('returns the created post with a CDN url and no double slash', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer good').send(validBody);
    expect(res.body.mediaUrl).toBe('https://cdn.example.com/uploads/user-1/abc.png');
    expect(res.body.createdAt).toBe('2026-12-18T08:00:00.000Z');
    expect(res.body).not.toHaveProperty('mediaKey');
  });
});

describe('GET /api/v2/posts', () => {
  it('is public, asks the store for 20 posts and keeps the newest-first order', async () => {
    const { app, store } = setup([makeStored('b'), makeStored('a')]);
    const res = await request(app).get('/api/v2/posts');
    expect(res.status).toBe(200);
    expect(store.listLatest).toHaveBeenCalledWith(20);
    expect(res.body.map((post: { _id: string }) => post._id)).toEqual(['b', 'a']);
    expect(res.body[0].mediaUrl).toBe('https://cdn.example.com/uploads/user-1/b.png');
  });

  it('turns a store failure into 500 without leaking the message', async () => {
    const { app, store } = setup();
    vi.mocked(store.listLatest).mockRejectedValueOnce(new Error('mongodb://secret-host failed'));
    const res = await request(app).get('/api/v2/posts');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});
