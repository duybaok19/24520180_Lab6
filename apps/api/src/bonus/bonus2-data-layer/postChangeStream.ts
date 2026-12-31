import { z } from 'zod';
import { serializePost, type StoredPost } from '../../sprints/sprint-2-signed-upload/postsRouter.js';

export interface PostChangeEvent {
  /** Resume token của sự kiện này. */
  _id: unknown;
  operationType: string;
  fullDocument?: unknown;
}

export interface PostChangeStream extends AsyncIterable<PostChangeEvent> {
  close(): Promise<void>;
}

export type PostChangeIssue =
  | { code: 'stream_error'; name: string }
  | { code: 'invalid_document' }
  | { code: 'publish_failed' };

export interface PostChangeListenerDeps {
  open(resumeAfter: unknown): PostChangeStream | Promise<PostChangeStream>;
  publish(payload: unknown): Promise<void>;
  cdnBaseUrl: string;
  onIssue(issue: PostChangeIssue): void;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  maxDelayMs?: number;
}

const BASE_DELAY_MS = 1000;
const DEFAULT_MAX_DELAY_MS = 30_000;

const documentSchema = z.object({
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string().min(1),
  mediaKey: z.string().min(1),
  clientRequestId: z.uuid().optional(),
  createdAt: z.date(),
});

class StreamEnded extends Error {
  constructor() {
    super('stream ended');
    this.name = 'StreamEnded';
  }
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    }
    signal?.addEventListener('abort', done);
  });
}

function toStoredPost(fullDocument: unknown): StoredPost | null {
  if (typeof fullDocument !== 'object' || fullDocument === null) return null;
  const raw = fullDocument as Record<string, unknown>;
  const id = raw._id == null ? '' : String(raw._id);
  if (!id) return null;
  const parsed = documentSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { clientRequestId, ...rest } = parsed.data;
  return { _id: id, ...rest, ...(clientRequestId ? { clientRequestId } : {}) };
}

export function startPostChangeListener(deps: PostChangeListenerDeps): { stop(): Promise<void> } {
  const { open, publish, cdnBaseUrl, onIssue, sleep = defaultSleep, maxDelayMs = DEFAULT_MAX_DELAY_MS } = deps;
  const abort = new AbortController();
  let current: PostChangeStream | null = null;
  let resumeAfter: unknown;
  let delay = BASE_DELAY_MS;

  async function handle(event: PostChangeEvent): Promise<void> {
    resumeAfter = event._id;
    delay = BASE_DELAY_MS;
    if (event.operationType !== 'insert') return;
    const post = toStoredPost(event.fullDocument);
    if (!post) {
      onIssue({ code: 'invalid_document' });
      return;
    }
    try {
      await publish(serializePost(post, cdnBaseUrl));
    } catch {
      onIssue({ code: 'publish_failed' });
    }
  }

  async function run(): Promise<void> {
    while (!abort.signal.aborted) {
      try {
        current = await open(resumeAfter);
        if (abort.signal.aborted) {
          // stop() được gọi trong lúc đang mở: đóng ngay stream vừa mở xong.
          await current.close().catch(() => undefined);
          break;
        }
        for await (const event of current) {
          if (abort.signal.aborted) break;
          await handle(event);
        }
        if (!abort.signal.aborted) throw new StreamEnded();
      } catch (error) {
        if (abort.signal.aborted) break;
        // Chỉ báo tên lỗi: message của driver có thể chứa chuỗi kết nối.
        onIssue({ code: 'stream_error', name: error instanceof Error ? error.name : 'UnknownError' });
        const wait = delay;
        delay = Math.min(delay * 2, maxDelayMs);
        await sleep(wait, abort.signal);
      } finally {
        current = null;
      }
    }
  }

  const loop = run();

  return {
    async stop() {
      abort.abort();
      await current?.close().catch(() => undefined);
      await loop;
    },
  };
}
