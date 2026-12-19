import { useEffect, useState } from 'react';
import { PostSchema, type Post } from '../../types/post';
import { mergePost } from './mergePost';

export interface ChannelLike {
  bind(event: string, callback: (data: unknown) => void): unknown;
  unbind_all(): void;
}

export interface PusherLike {
  subscribe(channelName: string): ChannelLike;
  unsubscribe(channelName: string): void;
  disconnect(): void;
}

const CHANNEL = 'posts';

// createPusher phải là một hàm ổn định (khai báo ngoài component) để effect chỉ chạy một lần.
export function useSocialFeed(initialPosts: Post[], createPusher: () => PusherLike): { posts: Post[] } {
  const [posts, setPosts] = useState<Post[]>(initialPosts);

  useEffect(() => {
    const pusher = createPusher();
    const channel = pusher.subscribe(CHANNEL);

    channel.bind('inserted', (rawDoc: unknown) => {
      const parsed = PostSchema.safeParse(rawDoc);
      if (!parsed.success) {
        return;
      }
      setPosts((previous) => mergePost(previous, parsed.data));
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(CHANNEL);
      pusher.disconnect();
    };
  }, [createPusher]);

  return { posts };
}
