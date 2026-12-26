import { FeedApp } from '../../homework/hw1-media-social/FeedApp';
import { putFileXhr } from '../../sprints/sprint-2-media-upload/putFileXhr';
import { uploadEvidence } from '../../sprints/sprint-2-media-upload/uploadEvidence';
import { createIndexedDbQueueStore } from './indexedDbStore';

// Trang thử cho e2e: FeedApp thật + uploadEvidence thật + IndexedDB thật; chỉ phần mạng bị Playwright giả lập.
// Không có đăng nhập thật, token ở đây chỉ là chuỗi mẫu và không bao giờ gọi tới dịch vụ ngoài.
const store = createIndexedDbQueueStore('lab6-offline-demo');
const deps = {
  baseUrl: '',
  getToken: () => Promise.resolve('demo-token'),
  fetchFn: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init),
  putFile: putFileXhr,
};
const createPusher = () => ({
  subscribe: () => ({ bind: () => undefined, unbind_all: () => undefined }),
  unsubscribe: () => undefined,
  disconnect: () => undefined,
});

export function OfflineDemo() {
  return (
    <FeedApp
      initialPosts={[]}
      stories={[]}
      createPusher={createPusher}
      username="demo"
      createPreviewUrl={(file) => URL.createObjectURL(file)}
      revokePreviewUrl={(url) => {
        URL.revokeObjectURL(url);
      }}
      upload={({ file, caption, clientRequestId, onProgress }) =>
        uploadEvidence({ file, caption, username: 'demo', clientRequestId, onProgress }, deps)
      }
      offline={{
        store,
        send: (queued) =>
          uploadEvidence(
            { file: queued.file, caption: queued.caption, username: queued.username, clientRequestId: queued.clientRequestId },
            deps,
          ),
      }}
    />
  );
}
