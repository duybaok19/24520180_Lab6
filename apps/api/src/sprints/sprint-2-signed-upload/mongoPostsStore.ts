import { PostModel } from '../../exercises/ex1-2-express-media/postModel.js';
import type { NewPost, PostsStore, StoredPost } from './postsRouter.js';

// Lớp nối mỏng với MongoDB (Mongoose 8, async/await, lean). Không có test đơn vị vì cần cơ sở dữ liệu thật.
export function createMongoPostsStore(): PostsStore {
  return {
    async create(input: NewPost): Promise<StoredPost> {
      const doc = await PostModel.create(input);
      return { _id: String(doc._id), ...input, createdAt: doc.createdAt };
    },
    async listLatest(limit: number): Promise<StoredPost[]> {
      const docs = await PostModel.find().sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map((doc) => ({
        _id: String(doc._id),
        authorUid: doc.authorUid,
        username: doc.username,
        caption: doc.caption,
        mediaKey: doc.mediaKey,
        createdAt: doc.createdAt,
      }));
    },
  };
}
