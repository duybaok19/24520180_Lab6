import { describe, expect, it } from 'vitest';
import type { Post } from '../../types/post';
import { feedReducer, type FeedItem } from './feedReducer';

function makePost(id: string, clientRequestId?: string): Post {
  return {
    _id: id,
    authorUid: 'uid-an',
    username: 'binh',
    caption: `Bài ${id}`,
    mediaUrl: `https://cdn.example.com/${id}.jpg`,
    createdAt: '2026-12-18T08:00:00.000Z',
    ...(clientRequestId ? { clientRequestId } : {}),
  };
}

const idA = '11111111-1111-4111-8111-111111111111';
const idB = '22222222-2222-4222-8222-222222222222';

const item = (id: string, status: FeedItem['status'] = 'confirmed', clientRequestId?: string): FeedItem => ({
  post: makePost(id, clientRequestId),
  status,
});
const labels = (state: FeedItem[]) => state.map((entry) => `${entry.post._id}${entry.status === 'queued' ? '~' : ''}`);

describe('feedReducer', () => {
  describe('received', () => {
    it('puts a received post on top', () => {
      expect(labels(feedReducer([item('a')], { type: 'received', post: makePost('b') }))).toEqual(['b', 'a']);
    });

    it('ignores a received post whose _id is already there', () => {
      const state = [item('a')];
      expect(feedReducer(state, { type: 'received', post: makePost('a') })).toBe(state);
    });

    it('replaces, in place, a queued card that has the same clientRequestId instead of adding a second card', () => {
      const state = [item('c'), item('local', 'queued', idA), item('a')];
      const next = feedReducer(state, { type: 'received', post: makePost('server-1', idA) });
      expect(labels(next)).toEqual(['c', 'server-1', 'a']);
      expect(next[1]?.status).toBe('confirmed');
    });

    it('does not touch a post from someone else that has another clientRequestId', () => {
      const state = [item('local', 'queued', idA)];
      expect(labels(feedReducer(state, { type: 'received', post: makePost('theirs', idB) }))).toEqual(['theirs', 'local~']);
    });
  });

  describe('queued', () => {
    it('adds a queued card on top', () => {
      const next = feedReducer([item('a')], { type: 'queued', post: makePost('local', idA) });
      expect(labels(next)).toEqual(['local~', 'a']);
    });

    it('does not add the same clientRequestId twice', () => {
      const state = [item('local', 'queued', idA)];
      expect(feedReducer(state, { type: 'queued', post: makePost('local-2', idA) })).toBe(state);
    });

    it('does not queue a card for a post that the server already confirmed', () => {
      const state = [item('server-1', 'confirmed', idA)];
      expect(feedReducer(state, { type: 'queued', post: makePost('local', idA) })).toBe(state);
    });
  });

  describe('synced', () => {
    it('swaps the queued card for the real post in place', () => {
      const state = [item('c'), item('local', 'queued', idA), item('a')];
      const next = feedReducer(state, { type: 'synced', clientRequestId: idA, post: makePost('server-1', idA) });
      expect(labels(next)).toEqual(['c', 'server-1', 'a']);
      expect(next[1]?.status).toBe('confirmed');
    });

    it('only drops the queued card when the real post already arrived through pusher', () => {
      const state = [item('server-1', 'confirmed', idA), item('local', 'queued', idA)];
      const next = feedReducer(state, { type: 'synced', clientRequestId: idA, post: makePost('server-1', idA) });
      expect(labels(next)).toEqual(['server-1']);
    });

    it('adds the post when there is no queued card (for example after a reload)', () => {
      const next = feedReducer([item('a')], { type: 'synced', clientRequestId: idA, post: makePost('server-1', idA) });
      expect(labels(next)).toEqual(['server-1', 'a']);
    });
  });

  describe('dropped', () => {
    it('removes the queued card with that clientRequestId', () => {
      const state = [item('local', 'queued', idA), item('a')];
      expect(labels(feedReducer(state, { type: 'dropped', clientRequestId: idA }))).toEqual(['a']);
    });

    it('never removes a confirmed post, even with the same id', () => {
      const state = [item('server-1', 'confirmed', idA)];
      expect(feedReducer(state, { type: 'dropped', clientRequestId: idA })).toBe(state);
    });

    it('keeps the state untouched for an unknown id', () => {
      const state = [item('a')];
      expect(feedReducer(state, { type: 'dropped', clientRequestId: idB })).toBe(state);
    });
  });

  it('never mutates the previous state', () => {
    const state = Object.freeze([Object.freeze(item('a'))]) as FeedItem[];
    expect(() => feedReducer(state, { type: 'received', post: makePost('b') })).not.toThrow();
    expect(() => feedReducer(state, { type: 'queued', post: makePost('c', idA) })).not.toThrow();
    expect(state).toHaveLength(1);
  });
});
