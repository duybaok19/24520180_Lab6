import { describe, expect, it } from 'vitest';
import type { Post } from '../../types/post';
import { mergePost } from './mergePost';

function makePost(id: string, caption = `Bài ${id}`): Post {
  return {
    _id: id,
    authorUid: 'uid-an',
    username: 'binh',
    caption,
    mediaUrl: `https://cdn.example.com/${id}.jpg`,
    createdAt: '2026-12-18T08:00:00.000Z',
  };
}

describe('mergePost', () => {
  it('puts a new post at the top of the feed', () => {
    const result = mergePost([makePost('a'), makePost('b')], makePost('c'));
    expect(result.map((post) => post._id)).toEqual(['c', 'a', 'b']);
  });

  it('works on an empty feed', () => {
    expect(mergePost([], makePost('a')).map((post) => post._id)).toEqual(['a']);
  });

  it('returns a new array when a post is added', () => {
    const posts = [makePost('a')];
    expect(mergePost(posts, makePost('b'))).not.toBe(posts);
  });

  it('returns the very same array when the _id already exists', () => {
    const posts = [makePost('a'), makePost('b')];
    expect(mergePost(posts, makePost('b'))).toBe(posts);
  });

  it('keeps the existing post instead of replacing it with a duplicate', () => {
    const posts = [makePost('a', 'bản gốc')];
    const result = mergePost(posts, makePost('a', 'bản trùng'));
    expect(result).toHaveLength(1);
    expect(result[0]?.caption).toBe('bản gốc');
  });

  it('does not mutate the input array', () => {
    const posts = Object.freeze([makePost('a')]) as Post[];
    expect(() => mergePost(posts, makePost('b'))).not.toThrow();
    expect(posts).toHaveLength(1);
  });

  it('merges many events without ever creating duplicates', () => {
    let feed: Post[] = [];
    for (const id of ['a', 'b', 'a', 'c', 'b', 'c', 'a']) {
      feed = mergePost(feed, makePost(id));
    }
    expect(feed.map((post) => post._id)).toEqual(['c', 'b', 'a']);
  });
});
