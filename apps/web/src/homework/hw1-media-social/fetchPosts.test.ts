import { describe, expect, it, vi } from 'vitest';
import { fetchPosts } from './fetchPosts';

const goodPost = {
  _id: 'p1',
  authorUid: 'uid-an',
  username: 'binh',
  caption: 'Bài 1',
  mediaUrl: 'https://cdn.example.com/p1.jpg',
  createdAt: '2026-12-18T08:00:00.000Z',
};

function respond(body: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
}

describe('fetchPosts', () => {
  it('requests the posts endpoint and returns validated posts', async () => {
    const fetchFn = respond([goodPost]);
    const posts = await fetchPosts({ baseUrl: 'https://api.example.test', fetchFn });
    expect(vi.mocked(fetchFn).mock.calls[0]?.[0]).toBe('https://api.example.test/api/v2/posts');
    expect(posts).toEqual([goodPost]);
  });

  it('throws on a non-ok status instead of parsing the error body as posts', async () => {
    await expect(fetchPosts({ baseUrl: 'https://api.example.test', fetchFn: respond({ error: 'x' }, 500) })).rejects.toThrow(
      'status 500',
    );
  });

  it('drops invalid items but keeps the valid ones', async () => {
    const bad = { ...goodPost, _id: 'p2', mediaUrl: 'javascript:alert(1)' };
    const posts = await fetchPosts({ baseUrl: 'https://api.example.test', fetchFn: respond([bad, goodPost, 42]) });
    expect(posts.map((post) => post._id)).toEqual(['p1']);
  });

  it('throws when the body is not a list', async () => {
    await expect(fetchPosts({ baseUrl: 'https://api.example.test', fetchFn: respond({ posts: [] }) })).rejects.toThrow(
      'not a list',
    );
  });

  it('passes the abort signal to fetch', async () => {
    const controller = new AbortController();
    const fetchFn = respond([]);
    await fetchPosts({ baseUrl: 'https://api.example.test', fetchFn, signal: controller.signal });
    expect(vi.mocked(fetchFn).mock.calls[0]?.[1]?.signal).toBe(controller.signal);
  });

  it('does not double the slash when the base url ends with one', async () => {
    const fetchFn = respond([]);
    await fetchPosts({ baseUrl: 'https://api.example.test/', fetchFn });
    expect(vi.mocked(fetchFn).mock.calls[0]?.[0]).toBe('https://api.example.test/api/v2/posts');
  });
});
