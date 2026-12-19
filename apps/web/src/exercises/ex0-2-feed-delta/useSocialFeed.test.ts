import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Post } from '../../types/post';
import { useSocialFeed, type PusherLike } from './useSocialFeed';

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

function createFakePusher() {
  const handlers = new Map<string, (data: unknown) => void>();
  const channel = {
    bind: vi.fn((event: string, callback: (data: unknown) => void) => {
      handlers.set(event, callback);
      return channel;
    }),
    unbind_all: vi.fn(),
  };
  const subscribedNames: string[] = [];
  const pusher = {
    subscribe: vi.fn((name: string) => {
      subscribedNames.push(name);
      return channel;
    }),
    unsubscribe: vi.fn(),
    disconnect: vi.fn(),
  } satisfies PusherLike;
  const createPusher = vi.fn((): PusherLike => pusher);
  const emit = (event: string, data: unknown) => {
    act(() => {
      handlers.get(event)?.(data);
    });
  };
  return { pusher, channel, createPusher, emit };
}

describe('useSocialFeed', () => {
  it('returns the initial posts', () => {
    const { createPusher } = createFakePusher();
    const initial = [makePost('a')];
    const { result } = renderHook(() => useSocialFeed(initial, createPusher));
    expect(result.current.posts).toEqual(initial);
  });

  it('creates one pusher and listens to inserted events on the posts channel', () => {
    const { createPusher, pusher, channel } = createFakePusher();
    renderHook(() => useSocialFeed([], createPusher));
    expect(createPusher).toHaveBeenCalledTimes(1);
    expect(pusher.subscribe).toHaveBeenCalledWith('posts');
    expect(channel.bind).toHaveBeenCalledWith('inserted', expect.any(Function));
  });

  it('does not connect again when the component re-renders', () => {
    const { createPusher, pusher } = createFakePusher();
    const { rerender } = renderHook(() => useSocialFeed([], createPusher));
    rerender();
    rerender();
    rerender();
    expect(createPusher).toHaveBeenCalledTimes(1);
    expect(pusher.subscribe).toHaveBeenCalledTimes(1);
  });

  it('puts a new valid post at the top without refetching', () => {
    const { createPusher, emit } = createFakePusher();
    const { result } = renderHook(() => useSocialFeed([makePost('a')], createPusher));
    emit('inserted', makePost('b'));
    expect(result.current.posts.map((post) => post._id)).toEqual(['b', 'a']);
  });

  it('ignores a post whose _id is already in the feed', () => {
    const { createPusher, emit } = createFakePusher();
    const { result } = renderHook(() => useSocialFeed([makePost('a')], createPusher));
    emit('inserted', makePost('a'));
    emit('inserted', makePost('b'));
    emit('inserted', makePost('b'));
    expect(result.current.posts.map((post) => post._id)).toEqual(['b', 'a']);
  });

  it('ignores payloads that fail the post schema', () => {
    const { createPusher, emit } = createFakePusher();
    const { result } = renderHook(() => useSocialFeed([makePost('a')], createPusher));
    emit('inserted', { ...makePost('b'), mediaUrl: 'javascript:alert(1)' });
    emit('inserted', { _id: 'c' });
    emit('inserted', null);
    emit('inserted', 'chuỗi');
    expect(result.current.posts.map((post) => post._id)).toEqual(['a']);
  });

  it('cleans up the channel and the connection exactly once on unmount', () => {
    const { createPusher, pusher, channel } = createFakePusher();
    const { unmount } = renderHook(() => useSocialFeed([], createPusher));
    expect(pusher.disconnect).not.toHaveBeenCalled();
    unmount();
    expect(channel.unbind_all).toHaveBeenCalledTimes(1);
    expect(pusher.unsubscribe).toHaveBeenCalledTimes(1);
    expect(pusher.unsubscribe).toHaveBeenCalledWith('posts');
    expect(pusher.disconnect).toHaveBeenCalledTimes(1);
  });

  it('unbinds before unsubscribing and disconnects last', () => {
    const { createPusher, pusher, channel } = createFakePusher();
    const { unmount } = renderHook(() => useSocialFeed([], createPusher));
    unmount();
    const unbindOrder = channel.unbind_all.mock.invocationCallOrder[0] ?? 0;
    const unsubscribeOrder = pusher.unsubscribe.mock.invocationCallOrder[0] ?? 0;
    const disconnectOrder = pusher.disconnect.mock.invocationCallOrder[0] ?? 0;
    expect(unbindOrder).toBeLessThan(unsubscribeOrder);
    expect(unsubscribeOrder).toBeLessThan(disconnectOrder);
  });
});
