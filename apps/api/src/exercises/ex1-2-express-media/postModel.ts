import { model, Schema } from 'mongoose';

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true, trim: true },
    caption: { type: String, required: true, trim: true, maxlength: 500 },
    mediaKey: { type: String, required: true },
    // Mã do client tạo (UUID) để gửi lại cùng một yêu cầu không tạo thêm bài.
    clientRequestId: { type: String },
  },
  { timestamps: true },
);

postSchema.index({ createdAt: -1 });
// Duy nhất theo từng người dùng; chỉ tính các bài có mã, nên bài cũ không có mã không đụng nhau.
postSchema.index(
  { authorUid: 1, clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } },
);

export const PostModel = model('Post', postSchema);
