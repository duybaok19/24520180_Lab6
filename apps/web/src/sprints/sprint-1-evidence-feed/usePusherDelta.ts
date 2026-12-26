import { useSocialFeed, type PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import type { Post } from '../../types/post';

// Hook của Sprint 1: dùng lại phần gộp theo _id và phần dọn kênh đã kiểm chứng ở Exercise 0.2.
// createPusher phải là hàm ổn định (khai báo ngoài component).
export function usePusherDelta(initialPosts: Post[], createPusher: () => PusherLike): { posts: Post[] } {
  return useSocialFeed(initialPosts, createPusher);
}
