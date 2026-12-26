import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type VerifyToken } from '../../exercises/ex1-2-express-media/requireAuth.js';

export interface StoredPost {
  _id: string;
  authorUid: string;
  username: string;
  caption: string;
  mediaKey: string;
  createdAt: Date;
}

export interface NewPost {
  authorUid: string;
  username: string;
  caption: string;
  mediaKey: string;
}

export interface PostsStore {
  create(input: NewPost): Promise<StoredPost>;
  listLatest(limit: number): Promise<StoredPost[]>;
}

export interface PostsRouterDeps {
  verifyToken: VerifyToken;
  store: PostsStore;
  cdnBaseUrl: string;
}

const LIST_LIMIT = 20;

const createPostSchema = z.object({
  caption: z.string().trim().min(1).max(500),
  username: z.string().trim().min(1).max(50),
  mediaKey: z.string(),
});

function serialize(post: StoredPost, cdnBaseUrl: string) {
  return {
    _id: post._id,
    authorUid: post.authorUid,
    username: post.username,
    caption: post.caption,
    mediaUrl: `${cdnBaseUrl.replace(/\/+$/, '')}/${post.mediaKey}`,
    createdAt: post.createdAt.toISOString(),
  };
}

export function createPostsRouter({ verifyToken, store, cdnBaseUrl }: PostsRouterDeps): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const posts = await store.listLatest(LIST_LIMIT);
    res.json(posts.map((post) => serialize(post, cdnBaseUrl)));
  });

  router.post('/', requireAuth(verifyToken), async (req, res) => {
    const uid = String(res.locals.uid);
    const body = createPostSchema.parse(req.body ?? {});
    // Chỉ cho gắn tệp nằm trong thư mục của chính người gọi, và không cho ký tự thoát thư mục.
    const ownKey = new RegExp(`^uploads/${uid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[A-Za-z0-9][A-Za-z0-9._-]*$`);
    if (!ownKey.test(body.mediaKey) || body.mediaKey.includes('..')) {
      res.status(400).json({ error: 'invalid_media_key' });
      return;
    }
    const created = await store.create({
      authorUid: uid,
      username: body.username,
      caption: body.caption,
      mediaKey: body.mediaKey,
    });
    res.status(201).json(serialize(created, cdnBaseUrl));
  });

  return router;
}
