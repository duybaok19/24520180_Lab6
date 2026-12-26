import { useRef } from 'react';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import { EvidencePostCard } from '../../sprints/sprint-1-evidence-feed/EvidencePostCard';
import { StoriesStrip } from '../../sprints/sprint-1-evidence-feed/StoriesStrip';
import type { StoryProps } from '../../sprints/sprint-1-evidence-feed/types';
import { ImageUpload, type UploadFn } from '../../sprints/sprint-2-media-upload/ImageUpload';
import type { Post } from '../../types/post';
import { useLiveFeed } from './useLiveFeed';

interface FeedAppProps {
  initialPosts: Post[];
  stories: StoryProps[];
  createPusher: () => PusherLike;
  upload: UploadFn;
  username: string;
  createPreviewUrl: (file: File) => string;
  revokePreviewUrl: (url: string) => void;
}

export function FeedApp({
  initialPosts,
  stories,
  createPusher,
  upload,
  username,
  createPreviewUrl,
  revokePreviewUrl,
}: FeedAppProps) {
  const { items, addPending, confirm, fail } = useLiveFeed(initialPosts, createPusher);
  const counter = useRef(0);

  // Bài tạm hiện ngay với ảnh xem trước; thành công thì thay bằng bài thật, thất bại thì gỡ.
  const handleUpload: UploadFn = async ({ file, caption, onProgress }) => {
    counter.current += 1;
    const tempId = `pending-${counter.current}`;
    const previewUrl = createPreviewUrl(file);
    addPending(tempId, {
      _id: tempId,
      authorUid: '',
      username,
      caption,
      mediaUrl: previewUrl,
      createdAt: new Date().toISOString(),
    });
    try {
      const post = await upload({ file, caption, onProgress });
      confirm(tempId, post);
      return post;
    } catch (error) {
      fail(tempId);
      throw error;
    } finally {
      revokePreviewUrl(previewUrl);
    }
  };

  return (
    <main>
      <h1>Dòng bằng chứng cộng đồng</h1>
      <StoriesStrip stories={stories} onSelect={() => undefined} />
      <h2>Gửi bằng chứng</h2>
      <ImageUpload upload={handleUpload} onCreated={() => undefined} />
      <h2>Bài mới nhất</h2>
      {items.length === 0 ? (
        <p>Chưa có bằng chứng nào</p>
      ) : (
        <section aria-label="Dòng bằng chứng">
          {items.map((item) => (
            <EvidencePostCard key={item.post._id} post={item.post} pending={item.pending} />
          ))}
        </section>
      )}
    </main>
  );
}
