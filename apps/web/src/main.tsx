import './bonus/bonus4-hardening/styles.css';
import { AppErrorBoundary } from './lib/AppErrorBoundary';
import { initObservability } from './lib/observability';
import { mountApp } from './exercises/ex0-1-react19-auth/mountApp';
import { parseRoute } from './homework/hw3-streak-tracker/route';
import { getScenario } from './homework/hw3-streak-tracker/scenarios';
import { StreakTracker } from './homework/hw3-streak-tracker/StreakTracker';
import { readPublicConfig } from './homework/hw1-media-social/readPublicConfig';
import { RealApp } from './homework/hw1-media-social/RealApp';
import { OfflineDemo } from './bonus/bonus1-offline/OfflineDemo';
import { createIndexedDbQueueStore } from './bonus/bonus1-offline/indexedDbStore';
import { createFirebaseAuth } from './lib/firebase';
import { createPusherFactory } from './lib/pusher';
import { FeedDemo } from './sprints/sprint-1-evidence-feed/FeedDemo';
import { putFileXhr } from './sprints/sprint-2-media-upload/putFileXhr';

// Thiếu biến VITE_* công khai thì chạy chế độ demo (dữ liệu hư cấu, không gọi mạng).
const config = readPublicConfig(import.meta.env);
const route = parseRoute(window.location.hash);

// Không có VITE_SENTRY_DSN thì bỏ qua (chạy local, CI, demo). Mọi giao diện đều nằm trong AppErrorBoundary.
initObservability(import.meta.env);
const root = document.getElementById('root');

// Đổi hash (ví dụ chuyển ?scenario=) thì tải lại trang để dựng đúng bộ dữ liệu.
window.addEventListener('hashchange', () => {
  window.location.reload();
});

if (route.page === 'tracker') {
  mountApp(
    root,
    <AppErrorBoundary>
      <StreakTracker {...getScenario(route.scenario)} />
    </AppErrorBoundary>,
  );
} else if (route.page === 'offline-demo') {
  mountApp(
    root,
    <AppErrorBoundary>
      <OfflineDemo />
    </AppErrorBoundary>,
  );
} else if (!config) {
  mountApp(
    root,
    <AppErrorBoundary>
      <FeedDemo />
    </AppErrorBoundary>,
  );
} else {
  const auth = createFirebaseAuth(config.firebase);
  mountApp(
    root,
    <AppErrorBoundary>
      <RealApp
        apiUrl={config.apiUrl}
        subscribe={auth.subscribe}
        getToken={auth.getToken}
        login={auth.login}
        fetchFn={(input, init) => fetch(input, init)}
        createPusher={createPusherFactory(config.pusher)}
        putFile={putFileXhr}
        offlineStore={createIndexedDbQueueStore()}
        createPreviewUrl={(file) => URL.createObjectURL(file)}
        revokePreviewUrl={(url) => {
          URL.revokeObjectURL(url);
        }}
      />
    </AppErrorBoundary>,
  );
}
