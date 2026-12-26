/** Ném ra khi một lần tải lên không gửi được vì mất mạng nhưng đã được lưu vào hàng đợi để tự gửi lại. */
export class QueuedForSyncError extends Error {
  constructor() {
    super('queued_for_sync');
    this.name = 'QueuedForSyncError';
  }
}
