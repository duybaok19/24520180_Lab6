import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../../exercises/ex1-2-express-media/errorHandler.js';
import { createPostsRouter, DuplicatePostError, type PostsStore, type StoredPost } from './postsRouter.js';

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
    findByClientRequestId: vi.fn(async () => null),
  };
  const app = express();
  app.use(express.json());
  app.use('/api/v2/posts', createPostsRouter({ verifyToken, store, cdnBaseUrl: 'https://cdn.example.com/' }));
  app.use(errorHandler);
  return { app, store, verifyToken };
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

describe('idempotent POST /api/v2/posts (bonus 1)', () => {
  const clientRequestId = '3f2b8c1e-6a4d-4e0b-9f57-1c2d3e4f5a6b';

  /** Kho giả có chỉ mục duy nhất theo (authorUid, clientRequestId) giống Mongo, và có độ trễ để tạo cuộc đua. */
  function makeRacingStore() {
    const rows: StoredPost[] = [];
    let counter = 0;
    const store: PostsStore = {
      listLatest: async () => rows,
      findByClientRequestId: async (authorUid, id) =>
        rows.find((row) => row.authorUid === authorUid && row.clientRequestId === id) ?? null,
      create: async (input) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (input.clientRequestId && rows.some((r) => r.authorUid === input.authorUid && r.clientRequestId === input.clientRequestId)) {
          throw new DuplicatePostError();
        }
        counter += 1;
        const row = makeStored(`id-${counter}`, input);
        rows.push(row);
        return row;
      },
    };
    const verifyToken = async (token: string) => ({ uid: token });
    const app = express();
    app.use(express.json());
    app.use('/api/v2/posts', createPostsRouter({ verifyToken, store, cdnBaseUrl: 'https://cdn.example.com' }));
    app.use(errorHandler);
    return { app, rows };
  }

  const bodyFor = (uid: string) => ({ ...validBody, mediaKey: `uploads/${uid}/abc.png`, clientRequestId });

  it('creates the post on the first call (201) and passes the id to the store', async () => {
    const { app, store } = setup();
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer good').send({ ...validBody, clientRequestId });
    expect(res.status).toBe(201);
    expect(store.findByClientRequestId).toHaveBeenCalledWith('user-1', clientRequestId);
    expect(store.create).toHaveBeenCalledWith(expect.objectContaining({ clientRequestId }));
    expect(res.body.clientRequestId).toBe(clientRequestId);
  });

  it('returns the stored post with 200 and writes nothing when the id was already used', async () => {
    const { app, store } = setup();
    vi.mocked(store.findByClientRequestId).mockResolvedValueOnce(makeStored('old', { clientRequestId }));
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer good').send({ ...validBody, clientRequestId });
    expect(res.status).toBe(200);
    expect(res.body._id).toBe('old');
    expect(store.create).not.toHaveBeenCalled();
  });

  it('still creates a new post every time when no clientRequestId is sent', async () => {
    const { app, store } = setup();
    await request(app).post('/api/v2/posts').set('Authorization', 'Bearer good').send(validBody);
    await request(app).post('/api/v2/posts').set('Authorization', 'Bearer good').send(validBody);
    expect(store.findByClientRequestId).not.toHaveBeenCalled();
    expect(store.create).toHaveBeenCalledTimes(2);
  });

  it.each(['not-a-uuid', '', '123', 42])('rejects the invalid clientRequestId %j with 400', async (bad) => {
    const { app, store } = setup();
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer good').send({ ...validBody, clientRequestId: bad });
    expect(res.status).toBe(400);
    expect(store.create).not.toHaveBeenCalled();
  });

  it('creates exactly one post when the same request is sent twice at once, and both calls get the same post', async () => {
    const { app, rows } = makeRacingStore();
    const send = () => request(app).post('/api/v2/posts').set('Authorization', 'Bearer u1').send(bodyFor('u1'));
    const [a, b] = await Promise.all([send(), send()]);
    expect(rows).toHaveLength(1);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(a.body._id).toBe(b.body._id);
  });

  it('survives a burst of ten identical submissions', async () => {
    const { app, rows } = makeRacingStore();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => request(app).post('/api/v2/posts').set('Authorization', 'Bearer u1').send(bodyFor('u1'))),
    );
    expect(rows).toHaveLength(1);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 200)).toHaveLength(9);
  });

  it('treats the same clientRequestId from two different users as two separate requests', async () => {
    const { app, rows } = makeRacingStore();
    const one = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer u1').send(bodyFor('u1'));
    const two = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer u2').send(bodyFor('u2'));
    expect([one.status, two.status]).toEqual([201, 201]);
    expect(rows).toHaveLength(2);
    expect(one.body._id).not.toBe(two.body._id);
  });

  it('rethrows the duplicate error when the winner cannot be found again, instead of swallowing it', async () => {
    const { app, store } = setup();
    vi.mocked(store.create).mockRejectedValueOnce(new DuplicatePostError());
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer good').send({ ...validBody, clientRequestId });
    expect(res.status).toBe(500);
  });
});
