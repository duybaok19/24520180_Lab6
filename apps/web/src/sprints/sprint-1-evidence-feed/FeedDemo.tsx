import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import type { Post } from '../../types/post';
import { EvidenceUploadForm } from './EvidenceUploadForm';
import { PostStream } from './PostStream';
import { StoriesStrip } from './StoriesStrip';
import type { StoryProps } from './types';

// Dữ liệu hư cấu để xem và kiểm thử giao diện, không dùng tên người thật.
const stories: StoryProps[] = [
  {
    id: 's1',
    title: 'Hiệp 1: tình huống tranh cãi',
    imageUrl: 'https://cdn.example.com/stories/s1.svg',
    verified: true,
    occurredAt: '2026-12-18T08:00:00.000Z',
  },
  {
    id: 's2',
    title: 'Hiệp 2: phát biểu sau trận',
    imageUrl: 'https://cdn.example.com/stories/s2.svg',
    verified: false,
    occurredAt: '2026-12-18T09:00:00.000Z',
  },
];

const posts: Post[] = [
  {
    _id: 'p2',
    authorUid: 'demo-uid-2',
    username: 'ban_demo_hai',
    caption: 'Ảnh chụp bảng điểm cuối trận',
    mediaUrl: 'https://cdn.example.com/uploads/demo/p2.svg',
    createdAt: '2026-12-18T09:30:00.000Z',
  },
  {
    _id: 'p1',
    authorUid: 'demo-uid-1',
    username: 'ban_demo_mot',
    caption: 'Ảnh chụp màn hình tình huống hiệp 1',
    mediaUrl: 'https://cdn.example.com/uploads/demo/p1.svg',
    createdAt: '2026-12-18T08:30:00.000Z',
  },
];

// Pusher giả không mở kết nối mạng; hàm khai báo ngoài component để effect chỉ chạy một lần.
function createOfflinePusher(): PusherLike {
  return {
    subscribe: () => ({ bind: () => undefined, unbind_all: () => undefined }),
    unsubscribe: () => undefined,
    disconnect: () => undefined,
  };
}

export function FeedDemo() {
  return (
    <main>
      <h1>Dòng bằng chứng cộng đồng</h1>
      <StoriesStrip stories={stories} onSelect={() => undefined} />
      <h2>Gửi bằng chứng</h2>
      <EvidenceUploadForm onSubmit={() => undefined} />
      <h2>Bài mới nhất</h2>
      <PostStream initialPosts={posts} createPusher={createOfflinePusher} />
    </main>
  );
}
