import { PostModel } from '../../exercises/ex1-2-express-media/postModel.js';
import type { PostChangeStream } from './postChangeStream.js';

/**
 * Keo mỏng giữa Mongoose và listener, không có test đơn vị vì cần MongoDB dạng replica set thật.
 * Lọc ngay trong pipeline để chỉ nhận sự kiện insert; `resumeAfter` là token của sự kiện cuối đã xử lý.
 */
export function openMongoPostChangeStream(resumeAfter: unknown): PostChangeStream {
  return PostModel.watch([{ $match: { operationType: 'insert' } }], {
    ...(resumeAfter ? { resumeAfter: resumeAfter as never } : {}),
  });
}
