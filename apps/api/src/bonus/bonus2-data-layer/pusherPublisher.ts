export interface PusherLike {
  trigger(channel: string, event: string, data: unknown): Promise<unknown>;
}

/** Kênh và sự kiện mà web đang nghe (apps/web, PostSchema). */
export const POSTS_CHANNEL = 'posts';
export const POST_INSERTED_EVENT = 'inserted';

export function createPostPublisher(pusher: PusherLike): (payload: unknown) => Promise<void> {
  return async (payload) => {
    await pusher.trigger(POSTS_CHANNEL, POST_INSERTED_EVENT, payload);
  };
}

export interface PusherConfig {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

const NAMES = ['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'] as const;

export function readPusherConfig(env: Record<string, string | undefined>): PusherConfig {
  const missing = NAMES.filter((name) => !env[name]?.trim());
  // Chỉ nêu tên biến thiếu, không bao giờ in giá trị.
  if (missing.length > 0) throw new Error(`Missing Pusher environment variables: ${missing.join(', ')}`);
  return {
    appId: String(env.PUSHER_APP_ID).trim(),
    key: String(env.PUSHER_KEY).trim(),
    secret: String(env.PUSHER_SECRET).trim(),
    cluster: String(env.PUSHER_CLUSTER).trim(),
  };
}
