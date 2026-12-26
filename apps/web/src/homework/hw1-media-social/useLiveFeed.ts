import { startTransition, useCallback, useEffect, useOptimistic, useReducer, useRef } from 'react';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import { shouldIgnoreEcho } from '../../bonus/bonus1-offline/clientRequestId';
import { PostSchema, type Post } from '../../types/post';
import { feedReducer, type FeedItem } from './feedReducer';

const CHANNEL = 'posts';

export interface LiveFeed {
  items: FeedItem[];
  /** Hiện thẻ tạm ngay (React 19 `useOptimistic`), chạy `task`, rồi thay bằng bài thật hoặc gỡ thẻ nếu lỗi. */
  submit: (draft: Post, task: () => Promise<Post>) => Promise<Post>;
  markQueued: (post: Post) => void;
  markSynced: (clientRequestId: string, post: Post) => void;
  markDropped: (clientRequestId: string) => void;
}

// createPusher phải là hàm ổn định (khai báo ngoài component) để effect chỉ chạy một lần.
export function useLiveFeed(initialPosts: Post[], createPusher: () => PusherLike): LiveFeed {
  const [base, dispatch] = useReducer(feedReducer, initialPosts, (posts): FeedItem[] =>
    posts.map((post) => ({ post, status: 'confirmed' })),
  );
  const [items, addOptimistic] = useOptimistic(base, (current: FeedItem[], draft: Post): FeedItem[] =>
    // Bài thật đã vào danh sách (cùng clientRequestId) thì không hiện thẻ tạm nữa, tránh một khoảnh khắc hiện đúp.
    current.some((entry) => entry.post.clientRequestId !== undefined && entry.post.clientRequestId === draft.clientRequestId)
      ? current
      : [{ post: draft, status: 'pending' }, ...current],
  );
  const pendingIds = useRef(new Set<string>());

  useEffect(() => {
    const pusher = createPusher();
    const channel = pusher.subscribe(CHANNEL);
    channel.bind('inserted', (raw: unknown) => {
      const parsed = PostSchema.safeParse(raw);
      if (!parsed.success) return;
      // Bản phát sóng của chính yêu cầu đang chờ: phản hồi HTTP sẽ thêm bài, nên bỏ qua để không đúp.
      if (shouldIgnoreEcho(parsed.data, pendingIds.current)) return;
      dispatch({ type: 'received', post: parsed.data });
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(CHANNEL);
      pusher.disconnect();
    };
  }, [createPusher]);

  const submit = useCallback(
    (draft: Post, task: () => Promise<Post>) =>
      new Promise<Post>((resolve, reject) => {
        startTransition(async () => {
          const id = draft.clientRequestId;
          if (id) pendingIds.current.add(id);
          addOptimistic(draft);
          try {
            const created = await task();
            dispatch({ type: 'received', post: created });
            resolve(created);
          } catch (error) {
            reject(error instanceof Error ? error : new Error(String(error)));
          } finally {
            if (id) pendingIds.current.delete(id);
          }
        });
      }),
    [addOptimistic],
  );

  const markQueued = useCallback((post: Post) => {
    dispatch({ type: 'queued', post });
  }, []);
  const markSynced = useCallback((clientRequestId: string, post: Post) => {
    dispatch({ type: 'synced', clientRequestId, post });
  }, []);
  const markDropped = useCallback((clientRequestId: string) => {
    dispatch({ type: 'dropped', clientRequestId });
  }, []);

  return { items, submit, markQueued, markSynced, markDropped };
}
