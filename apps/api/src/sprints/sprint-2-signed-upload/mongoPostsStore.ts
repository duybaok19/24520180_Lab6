import { PostModel } from '../../exercises/ex1-2-express-media/postModel.js';
import { DuplicatePostError, type NewPost, type PostsStore, type StoredPost } from './postsRouter.js';

function toStored(doc: { _id: unknown; authorUid: string; username: string; caption: string; mediaKey: string; clientRequestId?: string | null | undefined; createdAt: Date }): StoredPost {
  return {
    _id: String(doc._id),
    authorUid: doc.authorUid,
    username: doc.username,
    caption: doc.caption,
    mediaKey: doc.mediaKey,
    ...(doc.clientRequestId ? { clientRequestId: doc.clientRequestId } : {}),
    createdAt: doc.createdAt,
  };
}

// Lớp nối mỏng với MongoDB (Mongoose 8, async/await, lean). Không có test đơn vị vì cần cơ sở dữ liệu thật.
export function createMongoPostsStore(): PostsStore {
  return {
    async create(input: NewPost): Promise<StoredPost> {
      try {
        const doc = await PostModel.create(input);
        return { _id: String(doc._id), ...input, createdAt: doc.createdAt };
      } catch (error) {
        // 11000 là mã lỗi trùng khóa duy nhất của MongoDB.
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) throw new DuplicatePostError();
        throw error;
      }
    },
    async findByClientRequestId(authorUid: string, clientRequestId: string): Promise<StoredPost | null> {
      const doc = await PostModel.findOne({ authorUid, clientRequestId }).lean();
      return doc ? toStored(doc) : null;
    },
    async listLatest(limit: number): Promise<StoredPost[]> {
      const docs = await PostModel.find().sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map(toStored);
    },
  };
}
