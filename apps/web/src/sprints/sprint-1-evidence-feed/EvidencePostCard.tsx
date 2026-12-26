import { useState } from 'react';
import type { PostProps } from './types';

export function EvidencePostCard({ post, onShare, pending = false, queued = false }: PostProps) {
  const [liked, setLiked] = useState(false);
  const [verified, setVerified] = useState(false);

  return (
    <article aria-busy={pending ? 'true' : undefined}>
      <header>
        <h3>{post.username}</h3>
        <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleDateString('vi-VN')}</time>
      </header>
      <img src={post.mediaUrl} alt={post.caption} loading="lazy" />
      <p>{post.caption}</p>
      {pending ? <p>Đang đăng</p> : null}
      {queued ? <p>Chờ đồng bộ</p> : null}
      <div>
        <button
          type="button"
          aria-pressed={liked}
          aria-label={`Thích: ${post.caption}`}
          onClick={() => {
            setLiked((previous) => !previous);
          }}
        >
          {liked ? 'Đã thích' : 'Thích'}
        </button>
        <button
          type="button"
          aria-pressed={verified}
          aria-label={`Xác minh: ${post.caption}`}
          onClick={() => {
            setVerified((previous) => !previous);
          }}
        >
          {verified ? 'Đã xác minh' : 'Xác minh'}
        </button>
        <button
          type="button"
          aria-label={`Chia sẻ: ${post.caption}`}
          disabled={pending || queued}
          onClick={() => {
            onShare?.(post);
          }}
        >
          Chia sẻ
        </button>
      </div>
    </article>
  );
}
