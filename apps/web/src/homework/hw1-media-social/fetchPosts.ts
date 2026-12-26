import { PostSchema, type Post } from '../../types/post';

export interface FetchPostsOptions {
  baseUrl: string;
  fetchFn: typeof fetch;
  signal?: AbortSignal;
}

export async function fetchPosts({ baseUrl, fetchFn, signal }: FetchPostsOptions): Promise<Post[]> {
  const init: RequestInit = signal ? { signal } : {};
  const response = await fetchFn(`${baseUrl.replace(/\/+$/, '')}/api/v2/posts`, init);
  if (!response.ok) {
    throw new Error(`Loading posts failed with status ${response.status}`);
  }
  const body: unknown = await response.json();
  if (!Array.isArray(body)) {
    throw new Error('Posts response is not a list');
  }
  const posts: Post[] = [];
  for (const raw of body) {
    const parsed = PostSchema.safeParse(raw);
    if (parsed.success) posts.push(parsed.data);
  }
  return posts;
}
