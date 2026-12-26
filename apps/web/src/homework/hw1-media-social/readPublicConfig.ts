import { z } from 'zod';

// Chỉ các biến VITE_* công khai. Khóa bí mật (R2, Mongo, Pusher secret...) không bao giờ đi qua đây.
const nonEmpty = z.string().trim().min(1);

const EnvSchema = z.object({
  VITE_API_URL: z.url({ protocol: /^https?$/ }),
  VITE_PUSHER_KEY: nonEmpty,
  VITE_PUSHER_CLUSTER: nonEmpty,
  VITE_FIREBASE_API_KEY: nonEmpty,
  VITE_FIREBASE_AUTH_DOMAIN: nonEmpty,
  VITE_FIREBASE_PROJECT_ID: nonEmpty,
  VITE_FIREBASE_APP_ID: nonEmpty,
});

export interface PublicConfig {
  apiUrl: string;
  pusher: { key: string; cluster: string };
  firebase: { apiKey: string; authDomain: string; projectId: string; appId: string };
}

export function readPublicConfig(env: Record<string, unknown>): PublicConfig | null {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) return null;
  const v = parsed.data;
  return {
    apiUrl: v.VITE_API_URL,
    pusher: { key: v.VITE_PUSHER_KEY, cluster: v.VITE_PUSHER_CLUSTER },
    firebase: {
      apiKey: v.VITE_FIREBASE_API_KEY,
      authDomain: v.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: v.VITE_FIREBASE_PROJECT_ID,
      appId: v.VITE_FIREBASE_APP_ID,
    },
  };
}
