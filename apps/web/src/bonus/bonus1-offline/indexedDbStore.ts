import type { QueuedUpload, QueueStore } from './offlineQueue';

const STORE = 'queue';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error ?? new Error('IndexedDB request failed'));
    };
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => {
      resolve();
    };
    tx.onerror = () => {
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    };
    tx.onabort = () => {
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    };
  });
}

function open(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      // Khóa tự tăng giữ đúng thứ tự thêm vào; chỉ mục duy nhất theo clientRequestId chống thêm trùng.
      const store = req.result.createObjectStore(STORE, { autoIncrement: true });
      store.createIndex('clientRequestId', 'clientRequestId', { unique: true });
    };
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error ?? new Error('Cannot open IndexedDB'));
    };
  });
}

/** Hàng đợi bền trong IndexedDB: `File` được lưu nguyên vẹn bằng structured clone và còn sau khi tải lại trang. */
export function createIndexedDbQueueStore(name = 'lab6-offline-queue'): QueueStore {
  const db = open(name);
  return {
    async add(item: QueuedUpload) {
      const tx = (await db).transaction(STORE, 'readwrite');
      const existing = await request(tx.objectStore(STORE).index('clientRequestId').count(item.clientRequestId));
      if (existing === 0) tx.objectStore(STORE).add(item);
      await done(tx);
    },
    async list() {
      const tx = (await db).transaction(STORE, 'readonly');
      return (await request(tx.objectStore(STORE).getAll())) as QueuedUpload[];
    },
    async remove(clientRequestId: string) {
      const tx = (await db).transaction(STORE, 'readwrite');
      const key = await request(tx.objectStore(STORE).index('clientRequestId').getKey(clientRequestId));
      if (key !== undefined) tx.objectStore(STORE).delete(key);
      await done(tx);
    },
  };
}
