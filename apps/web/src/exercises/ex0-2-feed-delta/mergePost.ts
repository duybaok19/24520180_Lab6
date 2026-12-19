import type { Post } from '../../types/post';

export function mergePost(posts: readonly Post[], incoming: Post): Post[] {
  if (posts.some((post) => post._id === incoming._id)) {
    return posts as Post[];
  }
  return [incoming, ...posts];
}
