import { z } from 'zod';
import type { Post } from '../../types/post';

export const StorySchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  imageUrl: z.url({ protocol: /^https?$/ }),
  verified: z.boolean(),
  occurredAt: z.iso.datetime(),
});

export type StoryProps = z.infer<typeof StorySchema>;

export interface PostProps {
  post: Post;
  onShare?: (post: Post) => void;
  pending?: boolean;
  /** Đã lưu offline, đang chờ gửi khi có mạng. */
  queued?: boolean;
}
