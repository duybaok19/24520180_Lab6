import Pusher from 'pusher-js';
import type { PusherLike } from '../exercises/ex0-2-feed-delta/useSocialFeed';
import type { PublicConfig } from '../homework/hw1-media-social/readPublicConfig';

// Trả về một hàm ổn định để effect trong useLiveFeed chỉ chạy một lần. Key và cluster của Pusher là công khai.
export function createPusherFactory(config: PublicConfig['pusher']): () => PusherLike {
  return () => new Pusher(config.key, { cluster: config.cluster });
}
