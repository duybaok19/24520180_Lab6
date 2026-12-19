import { useState } from 'react';
import type { Post } from '../../types/post';

function PostItem({ post }: { post: Post }) {
  const [liked, setLiked] = useState(false);
  return (
    <article>
      <header>
        <h3>{post.username}</h3>
        <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleDateString('vi-VN')}</time>
      </header>
      <img src={post.mediaUrl} alt={post.caption} loading="lazy" />
      <p>{post.caption}</p>
      <button
        type="button"
        aria-pressed={liked}
        aria-label={`Thích ${post.caption}`}
        onClick={() => {
          setLiked((previous) => !previous);
        }}
      >
        {liked ? 'Đã thích' : 'Thích'}
      </button>
    </article>
  );
}

export function PostList({ posts }: { posts: Post[] }) {
  if (posts.length === 0) {
    return <p>Chưa có bằng chứng nào</p>;
  }
  return (
    <section aria-label="Danh sách bằng chứng">
      {posts.map((post) => (
        <PostItem key={post._id} post={post} />
      ))}
    </section>
  );
}
