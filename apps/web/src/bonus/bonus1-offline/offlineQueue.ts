import type { Post } from '../../types/post';

export interface QueuedUpload {
  clientRequestId: string;
  file: File;
  caption: string;
  username: string;
  queuedAt: string;
}

/** Kho lưu hàng đợi. Bản thật dùng IndexedDB (`indexedDbStore.ts`); bản trong bộ nhớ dùng cho test. */
export interface QueueStore {
  add(item: QueuedUpload): Promise<void>;
  /** Theo thứ tự được thêm vào. */
  list(): Promise<QueuedUpload[]>;
  remove(clientRequestId: string): Promise<void>;
}

export function createInMemoryQueueStore(): QueueStore {
  const items = new Map<string, QueuedUpload>();
  return {
    async add(item) {
      if (!items.has(item.clientRequestId)) items.set(item.clientRequestId, item);
    },
    async list() {
      return [...items.values()];
    },
    async remove(id) {
      items.delete(id);
    },
  };
}

export interface OfflineQueueOptions {
  store: QueueStore;
  /** Chạy lại toàn bộ luồng tải lên với cùng `clientRequestId`. */
  send: (item: QueuedUpload) => Promise<Post>;
  /** true: lỗi tạm thời, giữ lại và dừng; false: bỏ khỏi hàng đợi. */
  shouldRetry: (error: unknown) => boolean;
  onSynced: (item: QueuedUpload, created: Post) => void;
  onDropped: (item: QueuedUpload) => void;
}

export function createOfflineQueue({ store, send, shouldRetry, onSynced, onDropped }: OfflineQueueOptions) {
  let running: Promise<void> | null = null;

  async function run(): Promise<void> {
    for (const item of await store.list()) {
      try {
        const created = await send(item);
        // Chỉ xóa sau khi gửi thành công: nếu ứng dụng sập giữa chừng, lần sau gửi lại (máy chủ trả bài cũ nhờ clientRequestId).
        await store.remove(item.clientRequestId);
        onSynced(item, created);
      } catch (error) {
        if (shouldRetry(error)) return;
        await store.remove(item.clientRequestId);
        onDropped(item);
      }
    }
  }

  return {
    enqueue: (item: QueuedUpload) => store.add(item),
    list: () => store.list(),
    /** Mỗi lúc chỉ chạy một lượt; gọi chồng thì dùng chung lượt đang chạy. */
    flush(): Promise<void> {
      running ??= run().finally(() => {
        running = null;
      });
      return running;
    },
  };
}

export type OfflineQueue = ReturnType<typeof createOfflineQueue>;
