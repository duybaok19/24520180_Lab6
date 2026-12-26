import type { Request, RequestHandler, Response } from 'express';

/**
 * Kho đếm với ngữ nghĩa nguyên tử của Redis: `incr` = INCR rồi PEXPIRE khi khóa mới được tạo, `get` = GET.
 * Bản Redis thật chỉ cần hiện thực hai hàm này (ví dụ bằng một script Lua), phần còn lại giữ nguyên.
 */
export interface RateLimitStore {
  incr(key: string, ttlMs: number): Promise<number>;
  get(key: string): Promise<number>;
}

export function createInMemoryRateLimitStore(now: () => number): RateLimitStore {
  const entries = new Map<string, { count: number; expiresAt: number }>();
  const live = (key: string) => {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (now() >= entry.expiresAt) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  };
  return {
    // Hàm async nhưng không có await bên trong: mỗi lần gọi chạy trọn vẹn nên không mất lượt đếm.
    incr(key, ttlMs) {
      const entry = live(key);
      if (entry) {
        entry.count += 1;
        return Promise.resolve(entry.count);
      }
      entries.set(key, { count: 1, expiresAt: now() + ttlMs });
      return Promise.resolve(1);
    },
    get(key) {
      return Promise.resolve(live(key)?.count ?? 0);
    },
  };
}

export interface LimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface SlidingWindowLimiter {
  check(key: string): Promise<LimitResult>;
}

export interface SlidingWindowOptions {
  store: RateLimitStore;
  limit: number;
  windowMs: number;
  now: () => number;
}

/**
 * Cửa sổ trượt dạng hai bộ đếm: ước lượng = đếm cửa sổ trước * phần cửa sổ trước còn nằm trong khoảng nhìn lại + đếm cửa sổ hiện tại.
 * Yêu cầu bị từ chối vẫn được đếm (INCR trước, kiểm tra sau) để thao tác là nguyên tử; đổi lại, người spam liên tục sẽ không hồi lại.
 */
export function createSlidingWindowLimiter({ store, limit, windowMs, now }: SlidingWindowOptions): SlidingWindowLimiter {
  if (!Number.isInteger(limit) || limit < 1) throw new Error('limit must be a positive integer');
  if (!Number.isInteger(windowMs) || windowMs < 1) throw new Error('windowMs must be a positive integer');

  return {
    async check(key) {
      const current = now();
      const index = Math.floor(current / windowMs);
      const elapsed = current - index * windowMs;
      // Giữ khóa 2 cửa sổ để cửa sổ kế tiếp còn đọc được bộ đếm "trước".
      const count = await store.incr(`${key}:${index}`, windowMs * 2);
      const previous = await store.get(`${key}:${index - 1}`);
      const estimate = previous * (1 - elapsed / windowMs) + count;
      return {
        allowed: estimate <= limit,
        remaining: Math.max(0, Math.floor(limit - estimate)),
        // elapsed < windowMs nên phần dư luôn dương và ceil cho ít nhất 1 giây.
        retryAfterSeconds: Math.ceil((windowMs - elapsed) / 1000),
      };
    },
  };
}

export interface RateLimitMiddlewareOptions {
  limiter: SlidingWindowLimiter;
  keyOf: (req: Request, res: Response) => string;
}

export function rateLimit({ limiter, keyOf }: RateLimitMiddlewareOptions): RequestHandler {
  return async (req, res, next) => {
    let result: LimitResult;
    try {
      result = await limiter.check(keyOf(req, res));
    } catch {
      // Kho lỗi thì cho qua (fail-open): sự cố bộ đếm không được làm sập việc đăng bài.
      console.warn('rate limiter unavailable, letting the request through');
      next();
      return;
    }
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
      res.status(429).json({ error: 'rate_limited' });
      return;
    }
    next();
  };
}
