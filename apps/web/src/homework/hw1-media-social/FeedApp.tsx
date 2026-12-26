import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import { classifyUploadError } from '../../bonus/bonus1-offline/classifyUploadError';
import { createClientRequestId } from '../../bonus/bonus1-offline/clientRequestId';
import { createOfflineQueue, type QueuedUpload, type QueueStore } from '../../bonus/bonus1-offline/offlineQueue';
import { QueuedForSyncError } from '../../bonus/bonus1-offline/queuedForSync';
import { useOnlineFlush } from '../../bonus/bonus1-offline/useOnlineFlush';
import { EvidencePostCard } from '../../sprints/sprint-1-evidence-feed/EvidencePostCard';
import { StoriesStrip } from '../../sprints/sprint-1-evidence-feed/StoriesStrip';
import type { StoryProps } from '../../sprints/sprint-1-evidence-feed/types';
import { ImageUpload, type UploadFn } from '../../sprints/sprint-2-media-upload/ImageUpload';
import type { Post } from '../../types/post';
import { useLiveFeed } from './useLiveFeed';

export type ClientUploadFn = (input: {
  file: File;
  caption: string;
  clientRequestId: string;
  onProgress: (percent: number) => void;
}) => Promise<Post>;

export interface OfflineSupport {
  store: QueueStore;
  /** Chạy lại luồng tải lên cho một mục trong hàng đợi (cùng `clientRequestId`). */
  send: (queued: QueuedUpload) => Promise<Post>;
}

interface FeedAppProps {
  initialPosts: Post[];
  stories: StoryProps[];
  createPusher: () => PusherLike;
  upload: ClientUploadFn;
  username: string;
  createPreviewUrl: (file: File) => string;
  revokePreviewUrl: (url: string) => void;
  /** Không truyền thì mất mạng là lỗi như bình thường (thẻ bị gỡ, hiện thông báo). */
  offline?: OfflineSupport;
}

export function FeedApp({
  initialPosts,
  stories,
  createPusher,
  upload,
  username,
  createPreviewUrl,
  revokePreviewUrl,
  offline,
}: FeedAppProps) {
  const { items, submit, markQueued, markSynced, markDropped } = useLiveFeed(initialPosts, createPusher);
  const [dropNotice, setDropNotice] = useState(false);
  // Ảnh xem trước của các thẻ đang xếp hàng, thu hồi khi đã đồng bộ hoặc bị bỏ.
  const previews = useRef(new Map<string, string>());

  const release = useCallback(
    (clientRequestId: string) => {
      const url = previews.current.get(clientRequestId);
      if (url !== undefined) {
        previews.current.delete(clientRequestId);
        revokePreviewUrl(url);
      }
    },
    [revokePreviewUrl],
  );

  const queue = useMemo(
    () =>
      offline
        ? createOfflineQueue({
            store: offline.store,
            send: offline.send,
            shouldRetry: (error) => classifyUploadError(error) === 'retry',
            onSynced: (queued, created) => {
              markSynced(queued.clientRequestId, created);
              release(queued.clientRequestId);
            },
            onDropped: (queued) => {
              markDropped(queued.clientRequestId);
              release(queued.clientRequestId);
              setDropNotice(true);
            },
          })
        : null,
    [offline, markSynced, markDropped, release],
  );

  const draftOf = useCallback(
    (clientRequestId: string, caption: string, mediaUrl: string, createdAt: string): Post => ({
      _id: `pending-${clientRequestId}`,
      authorUid: '',
      username,
      caption,
      mediaUrl,
      createdAt,
      clientRequestId,
    }),
    [username],
  );

  // Sau khi tải lại trang: dựng lại các thẻ "Chờ đồng bộ" từ hàng đợi đã lưu.
  useEffect(() => {
    if (!queue) return;
    let cancelled = false;
    void queue.list().then((saved) => {
      if (cancelled) return;
      for (const entry of saved) {
        if (previews.current.has(entry.clientRequestId)) continue;
        const url = createPreviewUrl(entry.file);
        previews.current.set(entry.clientRequestId, url);
        markQueued(draftOf(entry.clientRequestId, entry.caption, url, entry.queuedAt));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [queue, createPreviewUrl, markQueued, draftOf]);

  const flush = useCallback(() => (queue ? queue.flush() : Promise.resolve()), [queue]);
  useOnlineFlush(flush);

  // Thẻ tạm hiện ngay với ảnh xem trước; thành công thì thay bằng bài thật, thất bại thì gỡ.
  const handleUpload: UploadFn = async ({ file, caption, onProgress }) => {
    const clientRequestId = createClientRequestId();
    const previewUrl = createPreviewUrl(file);
    const createdAt = new Date().toISOString();
    const draft = draftOf(clientRequestId, caption, previewUrl, createdAt);
    let keepPreview = false;
    try {
      return await submit(draft, async () => {
        try {
          return await upload({ file, caption, clientRequestId, onProgress });
        } catch (error) {
          if (queue && classifyUploadError(error) === 'retry') {
            await queue.enqueue({ clientRequestId, file, caption, username, queuedAt: createdAt });
            previews.current.set(clientRequestId, previewUrl);
            keepPreview = true;
            markQueued(draft);
            throw new QueuedForSyncError();
          }
          throw error;
        }
      });
    } finally {
      if (!keepPreview) revokePreviewUrl(previewUrl);
    }
  };

  return (
    <main>
      <h1>Dòng bằng chứng cộng đồng</h1>
      <StoriesStrip stories={stories} onSelect={() => undefined} />
      <h2>Gửi bằng chứng</h2>
      {dropNotice ? <p role="alert">Một bằng chứng đã lưu bị máy chủ từ chối nên đã bị xóa</p> : null}
      <ImageUpload upload={handleUpload} onCreated={() => undefined} />
      <h2>Bài mới nhất</h2>
      {items.length === 0 ? (
        <p>Chưa có bằng chứng nào</p>
      ) : (
        <section aria-label="Dòng bằng chứng">
          {items.map((item) => (
            <EvidencePostCard
              key={item.post._id}
              post={item.post}
              pending={item.status === 'pending'}
              queued={item.status === 'queued'}
            />
          ))}
        </section>
      )}
    </main>
  );
}
