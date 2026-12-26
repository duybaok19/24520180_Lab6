export interface FrameBatcherOptions {
  schedule: (callback: () => void) => number;
  cancel: (id: number) => void;
  onFlush: (chunk: string) => void;
}

/** Gom các token đến dồn dập thành một lần cập nhật cho mỗi khung hình, thay vì một `setState` cho mỗi token. */
export function createFrameBatcher({ schedule, cancel, onFlush }: FrameBatcherOptions) {
  let buffer = '';
  let pending: number | null = null;
  let disposed = false;

  function flush(): void {
    pending = null;
    if (buffer === '') return;
    const chunk = buffer;
    buffer = '';
    onFlush(chunk);
  }

  return {
    push(token: string): void {
      if (disposed) return;
      buffer += token;
      pending ??= schedule(flush);
    },
    flushNow(): void {
      if (pending !== null) {
        cancel(pending);
        pending = null;
      }
      flush();
    },
    /** Bỏ luôn token chưa hiển thị (ví dụ khi đổi cuộc trò chuyện). */
    clear(): void {
      if (pending !== null) {
        cancel(pending);
        pending = null;
      }
      buffer = '';
    },
    dispose(): void {
      disposed = true;
      this.clear();
    },
  };
}
