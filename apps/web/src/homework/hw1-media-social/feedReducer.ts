import type { Post } from '../../types/post';

export type FeedStatus = 'confirmed' | 'pending' | 'queued';

export interface FeedItem {
  post: Post;
  /** `pending`: đang gửi (chỉ do `useOptimistic` thêm vào). `queued`: đã lưu offline, chờ đồng bộ. */
  status: FeedStatus;
}

export type FeedAction =
  | { type: 'received'; post: Post }
  | { type: 'queued'; post: Post }
  | { type: 'synced'; clientRequestId: string; post: Post }
  | { type: 'dropped'; clientRequestId: string };

const hasId = (state: readonly FeedItem[], id: string) => state.some((entry) => entry.post._id === id);
const indexOfRequest = (state: readonly FeedItem[], clientRequestId: string) =>
  state.findIndex((entry) => entry.post.clientRequestId === clientRequestId);
const indexOfQueued = (state: readonly FeedItem[], clientRequestId: string) =>
  state.findIndex((entry) => entry.status === 'queued' && entry.post.clientRequestId === clientRequestId);

export function feedReducer(state: FeedItem[], action: FeedAction): FeedItem[] {
  switch (action.type) {
    case 'received': {
      if (hasId(state, action.post._id)) return state;
      const { clientRequestId } = action.post;
      const queuedIndex = clientRequestId === undefined ? -1 : indexOfQueued(state, clientRequestId);
      // Bản phát sóng của bài đang xếp hàng: thay tại chỗ thay vì thêm thẻ thứ hai.
      if (queuedIndex !== -1) {
        return state.map((entry, position) => (position === queuedIndex ? { post: action.post, status: 'confirmed' } : entry));
      }
      return [{ post: action.post, status: 'confirmed' }, ...state];
    }

    case 'queued': {
      const { clientRequestId } = action.post;
      if (clientRequestId !== undefined && indexOfRequest(state, clientRequestId) !== -1) return state;
      return [{ post: action.post, status: 'queued' }, ...state];
    }

    case 'synced': {
      const index = indexOfQueued(state, action.clientRequestId);
      if (index === -1) return feedReducer(state, { type: 'received', post: action.post });
      // Bài thật có thể đã đến trước qua Pusher: khi đó chỉ cần bỏ thẻ chờ để không bị đúp.
      if (hasId(state, action.post._id)) return state.filter((_, position) => position !== index);
      return state.map((entry, position) => (position === index ? { post: action.post, status: 'confirmed' } : entry));
    }

    case 'dropped': {
      const index = indexOfQueued(state, action.clientRequestId);
      if (index === -1) return state;
      return state.filter((_, position) => position !== index);
    }
  }
}
