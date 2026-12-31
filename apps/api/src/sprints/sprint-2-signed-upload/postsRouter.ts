import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type VerifyToken } from '../../exercises/ex1-2-express-media/requireAuth.js';

export interface StoredPost {
  _id: string;
  authorUid: string;
  username: string;
  caption: string;
  mediaKey: string;
  clientRequestId?: string;
  createdAt: Date;
}

export interface NewPost {
  authorUid: string;
  username: string;
  caption: string;
  mediaKey: string;
  clientRequestId?: string;
}

/** Kho báo trùng cặp (authorUid, clientRequestId): có một request khác đã tạo bài này trước. */
export class DuplicatePostError extends Error {
  constructor() {
    super('duplicate_client_request');
    this.name = 'DuplicatePostError';
  }
}

export interface PostsStore {
  create(input: NewPost): Promise<StoredPost>;
  listLatest(limit: number): Promise<StoredPost[]>;
  findByClientRequestId(authorUid: string, clientRequestId: string): Promise<StoredPost | null>;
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
  clientRequestId: z.uuid().optional(),
});

/** Hình dạng công khai của một bài: dùng chung cho REST và cho sự kiện Pusher để web chỉ cần một PostSchema. */
export function serializePost(post: StoredPost, cdnBaseUrl: string) {
  return {
    _id: post._id,
    authorUid: post.authorUid,
    username: post.username,
    caption: post.caption,
    mediaUrl: `${cdnBaseUrl.replace(/\/+$/, '')}/${post.mediaKey}`,
    ...(post.clientRequestId ? { clientRequestId: post.clientRequestId } : {}),
    createdAt: post.createdAt.toISOString(),
  };
}

export function createPostsRouter({ verifyToken, store, cdnBaseUrl }: PostsRouterDeps): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const posts = await store.listLatest(LIST_LIMIT);
    res.json(posts.map((post) => serializePost(post, cdnBaseUrl)));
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
    const { clientRequestId } = body;
    if (clientRequestId) {
      // Gửi lại cùng một yêu cầu thì trả đúng bài đã lưu, không ghi thêm dòng nào.
      const existing = await store.findByClientRequestId(uid, clientRequestId);
      if (existing) {
        res.status(200).json(serializePost(existing, cdnBaseUrl));
        return;
      }
    }
    try {
      const created = await store.create({
        authorUid: uid,
        username: body.username,
        caption: body.caption,
        mediaKey: body.mediaKey,
        ...(clientRequestId ? { clientRequestId } : {}),
      });
      res.status(201).json(serializePost(created, cdnBaseUrl));
    } catch (error) {
      // Hai request song song: request thua cuộc đọc lại bài của request thắng thay vì báo lỗi.
      if (error instanceof DuplicatePostError && clientRequestId) {
        const winner = await store.findByClientRequestId(uid, clientRequestId);
        if (winner) {
          res.status(200).json(serializePost(winner, cdnBaseUrl));
          return;
        }
      }
      throw error;
    }
  });

  return router;
}
