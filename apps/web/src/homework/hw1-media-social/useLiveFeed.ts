import { useCallback, useEffect, useReducer } from 'react';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import { PostSchema, type Post } from '../../types/post';
import { feedReducer, type FeedItem } from './feedReducer';

const CHANNEL = 'posts';

export interface LiveFeed {
  items: FeedItem[];
  addPending: (tempId: string, post: Post) => void;
  confirm: (tempId: string, post: Post) => void;
  fail: (tempId: string) => void;
}

// createPusher phải là hàm ổn định (khai báo ngoài component) để effect chỉ chạy một lần.
export function useLiveFeed(initialPosts: Post[], createPusher: () => PusherLike): LiveFeed {
  const [items, dispatch] = useReducer(feedReducer, initialPosts, (posts): FeedItem[] =>
    posts.map((post) => ({ post, pending: false })),
  );

  useEffect(() => {
    const pusher = createPusher();
    const channel = pusher.subscribe(CHANNEL);
    channel.bind('inserted', (raw: unknown) => {
      const parsed = PostSchema.safeParse(raw);
      if (parsed.success) dispatch({ type: 'received', post: parsed.data });
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(CHANNEL);
      pusher.disconnect();
    };
  }, [createPusher]);

  const addPending = useCallback((tempId: string, post: Post) => {
    dispatch({ type: 'pending', tempId, post });
  }, []);
  const confirm = useCallback((tempId: string, post: Post) => {
    dispatch({ type: 'confirmed', tempId, post });
  }, []);
  const fail = useCallback((tempId: string) => {
    dispatch({ type: 'failed', tempId });
  }, []);

  return { items, addPending, confirm, fail };
}
