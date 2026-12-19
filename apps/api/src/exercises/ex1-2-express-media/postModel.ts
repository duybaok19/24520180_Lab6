import { model, Schema } from 'mongoose';

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true, trim: true },
    caption: { type: String, required: true, trim: true, maxlength: 500 },
    mediaKey: { type: String, required: true },
  },
  { timestamps: true },
);

postSchema.index({ createdAt: -1 });

export const PostModel = model('Post', postSchema);
