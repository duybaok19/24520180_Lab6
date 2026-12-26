import { describe, expect, it } from 'vitest';
import type { Post } from '../../types/post';
import { feedReducer, type FeedItem } from './feedReducer';

function makePost(id: string): Post {
  return {
    _id: id,
    authorUid: 'uid-an',
    username: 'binh',
    caption: `Bài ${id}`,
    mediaUrl: `https://cdn.example.com/${id}.jpg`,
    createdAt: '2026-12-18T08:00:00.000Z',
  };
}

const item = (id: string, pending = false): FeedItem => ({ post: makePost(id), pending });
const ids = (state: FeedItem[]) => state.map((entry) => `${entry.post._id}${entry.pending ? '*' : ''}`);

describe('feedReducer', () => {
  it('puts a received post on top', () => {
    expect(ids(feedReducer([item('a')], { type: 'received', post: makePost('b') }))).toEqual(['b', 'a']);
  });

  it('ignores a received post whose _id is already there', () => {
    const state = [item('a')];
    expect(feedReducer(state, { type: 'received', post: makePost('a') })).toBe(state);
  });

  it('adds a pending post on top with its temporary id', () => {
    const next = feedReducer([item('a')], { type: 'pending', tempId: 'tmp-1', post: makePost('ignored') });
    expect(ids(next)).toEqual(['tmp-1*', 'a']);
  });

  it('replaces the pending post in place when the real post is confirmed', () => {
    const state = feedReducer([item('a')], { type: 'pending', tempId: 'tmp-1', post: makePost('x') });
    const withNewer = feedReducer(state, { type: 'received', post: makePost('c') });
    const next = feedReducer(withNewer, { type: 'confirmed', tempId: 'tmp-1', post: makePost('real') });
    expect(ids(next)).toEqual(['c', 'real', 'a']);
  });

  it('only drops the pending post when the real one already arrived through pusher', () => {
    let state = feedReducer([item('a')], { type: 'pending', tempId: 'tmp-1', post: makePost('x') });
    state = feedReducer(state, { type: 'received', post: makePost('real') });
    state = feedReducer(state, { type: 'confirmed', tempId: 'tmp-1', post: makePost('real') });
    expect(ids(state)).toEqual(['real', 'a']);
  });

  it('does not show a post twice when pusher delivers it after the confirmation', () => {
    let state = feedReducer([], { type: 'pending', tempId: 'tmp-1', post: makePost('x') });
    state = feedReducer(state, { type: 'confirmed', tempId: 'tmp-1', post: makePost('real') });
    state = feedReducer(state, { type: 'received', post: makePost('real') });
    expect(ids(state)).toEqual(['real']);
  });

  it('removes the pending post when the upload fails', () => {
    const state = feedReducer([item('a')], { type: 'pending', tempId: 'tmp-1', post: makePost('x') });
    expect(ids(feedReducer(state, { type: 'failed', tempId: 'tmp-1' }))).toEqual(['a']);
  });

  it('keeps the state untouched for an unknown temporary id', () => {
    const state = [item('a')];
    expect(feedReducer(state, { type: 'failed', tempId: 'nope' })).toBe(state);
    expect(ids(feedReducer(state, { type: 'confirmed', tempId: 'nope', post: makePost('b') }))).toEqual(['a']);
  });

  it('never mutates the previous state', () => {
    const state = Object.freeze([Object.freeze(item('a'))]) as FeedItem[];
    expect(() => feedReducer(state, { type: 'received', post: makePost('b') })).not.toThrow();
    expect(state).toHaveLength(1);
  });
});
