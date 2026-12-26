import { ErrorBoundary } from '@sentry/react';
import type { ReactNode } from 'react';

/** Lỗi khi render gửi lên Sentry (nếu đã khởi tạo) và người dùng thấy thông báo thay vì trang trắng. Không hiện nội dung lỗi. */
export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary
      fallback={
        <div role="alert">
          <p>Đã có lỗi xảy ra. Hãy tải lại trang và thử lại.</p>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}
