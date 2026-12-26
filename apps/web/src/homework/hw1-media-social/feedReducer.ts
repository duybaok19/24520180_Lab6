import type { Post } from '../../types/post';

export interface FeedItem {
  post: Post;
  pending: boolean;
}

export type FeedAction =
  | { type: 'received'; post: Post }
  | { type: 'pending'; tempId: string; post: Post }
  | { type: 'confirmed'; tempId: string; post: Post }
  | { type: 'failed'; tempId: string };

const hasId = (state: readonly FeedItem[], id: string) => state.some((entry) => entry.post._id === id);

export function feedReducer(state: FeedItem[], action: FeedAction): FeedItem[] {
  switch (action.type) {
    case 'received':
      if (hasId(state, action.post._id)) return state;
      return [{ post: action.post, pending: false }, ...state];

    case 'pending':
      if (hasId(state, action.tempId)) return state;
      return [{ post: { ...action.post, _id: action.tempId }, pending: true }, ...state];

    case 'confirmed': {
      const index = state.findIndex((entry) => entry.post._id === action.tempId);
      if (index === -1) return state;
      // Bài thật có thể đã đến trước qua Pusher: khi đó chỉ cần bỏ bài tạm để không bị đúp.
      if (hasId(state, action.post._id)) return state.filter((_, position) => position !== index);
      return state.map((entry, position) => (position === index ? { post: action.post, pending: false } : entry));
    }

    case 'failed':
      if (!hasId(state, action.tempId)) return state;
      return state.filter((entry) => entry.post._id !== action.tempId);
  }
}
