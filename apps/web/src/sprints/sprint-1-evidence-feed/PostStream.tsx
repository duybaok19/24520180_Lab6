import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import type { Post } from '../../types/post';
import { EvidencePostCard } from './EvidencePostCard';
import { usePusherDelta } from './usePusherDelta';

interface PostStreamProps {
  initialPosts: Post[];
  createPusher: () => PusherLike;
  onShare?: (post: Post) => void;
}

export function PostStream({ initialPosts, createPusher, onShare }: PostStreamProps) {
  const { posts } = usePusherDelta(initialPosts, createPusher);

  if (posts.length === 0) {
    return <p>Chưa có bằng chứng nào</p>;
  }

  return (
    <section aria-label="Dòng bằng chứng">
      {posts.map((post) => (
        <EvidencePostCard key={post._id} post={post} {...(onShare ? { onShare } : {})} />
      ))}
    </section>
  );
}
