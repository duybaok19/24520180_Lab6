import { mountApp } from './exercises/ex0-1-react19-auth/mountApp';
import { parseRoute } from './homework/hw3-streak-tracker/route';
import { getScenario } from './homework/hw3-streak-tracker/scenarios';
import { StreakTracker } from './homework/hw3-streak-tracker/StreakTracker';
import { readPublicConfig } from './homework/hw1-media-social/readPublicConfig';
import { RealApp } from './homework/hw1-media-social/RealApp';
import { createFirebaseAuth } from './lib/firebase';
import { createPusherFactory } from './lib/pusher';
import { FeedDemo } from './sprints/sprint-1-evidence-feed/FeedDemo';
import { putFileXhr } from './sprints/sprint-2-media-upload/putFileXhr';

// Thiếu biến VITE_* công khai thì chạy chế độ demo (dữ liệu hư cấu, không gọi mạng).
const config = readPublicConfig(import.meta.env);
const route = parseRoute(window.location.hash);

// Đổi hash (ví dụ chuyển ?scenario=) thì tải lại trang để dựng đúng bộ dữ liệu.
window.addEventListener('hashchange', () => {
  window.location.reload();
});

if (route.page === 'tracker') {
  mountApp(document.getElementById('root'), <StreakTracker {...getScenario(route.scenario)} />);
} else if (!config) {
  mountApp(document.getElementById('root'), <FeedDemo />);
} else {
  const auth = createFirebaseAuth(config.firebase);
  mountApp(
    document.getElementById('root'),
    <RealApp
      apiUrl={config.apiUrl}
      subscribe={auth.subscribe}
      getToken={auth.getToken}
      login={auth.login}
      fetchFn={(input, init) => fetch(input, init)}
      createPusher={createPusherFactory(config.pusher)}
      putFile={putFileXhr}
      createPreviewUrl={(file) => URL.createObjectURL(file)}
      revokePreviewUrl={(url) => {
        URL.revokeObjectURL(url);
      }}
    />,
  );
}
