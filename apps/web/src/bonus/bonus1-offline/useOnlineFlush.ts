import { useEffect } from 'react';

/** Đẩy hàng đợi ngay khi vào trang (nếu đang có mạng) và mỗi khi trình duyệt báo `online`. */
export function useOnlineFlush(flush: () => Promise<void>): void {
  useEffect(() => {
    const run = () => {
      void flush();
    };
    if (navigator.onLine) run();
    window.addEventListener('online', run);
    return () => {
      window.removeEventListener('online', run);
    };
  }, [flush]);
}
