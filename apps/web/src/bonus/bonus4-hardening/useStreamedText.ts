import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { createFrameBatcher } from './frameBatcher';

/** Nhận token dồn dập từ mô hình nhưng chỉ render tối đa một lần mỗi khung hình, trong `startTransition`. */
export function useStreamedText() {
  const [text, setText] = useState('');
  const batcher = useRef<ReturnType<typeof createFrameBatcher> | null>(null);

  useEffect(() => {
    const instance = createFrameBatcher({
      schedule: (callback) => requestAnimationFrame(callback),
      cancel: (id) => {
        cancelAnimationFrame(id);
      },
      onFlush: (chunk) => {
        startTransition(() => {
          setText((current) => current + chunk);
        });
      },
    });
    batcher.current = instance;
    return () => {
      instance.dispose();
      batcher.current = null;
    };
  }, []);

  const push = useCallback((token: string) => {
    batcher.current?.push(token);
  }, []);

  const reset = useCallback(() => {
    batcher.current?.clear();
    setText('');
  }, []);

  return { text, push, reset };
}
