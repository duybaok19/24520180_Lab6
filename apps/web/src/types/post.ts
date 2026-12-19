import { z } from 'zod';

export const PostSchema = z.object({
  _id: z.string(),
  authorUid: z.string(),
  username: z.string(),
  caption: z.string(),
  mediaUrl: z.url({ protocol: /^https?$/ }),
  createdAt: z.iso.datetime(),
});

export type Post = z.infer<typeof PostSchema>;
