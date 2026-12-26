import { z } from 'zod';

export const PostSchema = z.object({
  _id: z.string(),
  authorUid: z.string(),
  username: z.string(),
  caption: z.string(),
  mediaUrl: z.url({ protocol: /^https?$/ }),
  createdAt: z.iso.datetime(),
  // Mã do client tạo khi gửi bài; dùng để nhận ra bản phát sóng của chính mình và để gửi lại không tạo bài trùng.
  clientRequestId: z.uuid().optional(),
});

export type Post = z.infer<typeof PostSchema>;
