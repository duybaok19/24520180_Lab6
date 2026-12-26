import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import type { Post } from '../../types/post';
import { usePusherDelta } from './usePusherDelta';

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

function makeFakePusher() {
  let handler: (data: unknown) => void = () => undefined;
  const channel = {
    bind: vi.fn((_event: string, callback: (data: unknown) => void) => {
      handler = callback;
    }),
    unbind_all: vi.fn(),
  };
  const pusher: PusherLike = {
    subscribe: vi.fn(() => channel),
    unsubscribe: vi.fn(),
    disconnect: vi.fn(),
  };
  return { pusher, channel, emit: (data: unknown) => handler(data) };
}

describe('usePusherDelta', () => {
  it('prepends a new post on top of the existing ones', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { result } = renderHook(() => usePusherDelta([makePost('a')], create));
    act(() => {
      fake.emit(makePost('b'));
    });
    expect(result.current.posts.map((post) => post._id)).toEqual(['b', 'a']);
  });

  it('ignores a post whose _id is already in the feed', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { result } = renderHook(() => usePusherDelta([makePost('a')], create));
    act(() => {
      fake.emit(makePost('a'));
      fake.emit(makePost('b'));
      fake.emit(makePost('b'));
    });
    expect(result.current.posts.map((post) => post._id)).toEqual(['b', 'a']);
  });

  it('ignores a payload that does not match the post schema', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { result } = renderHook(() => usePusherDelta([], create));
    act(() => {
      fake.emit({ _id: 'x', mediaUrl: 'javascript:alert(1)' });
    });
    expect(result.current.posts).toEqual([]);
  });

  it('cleans up the channel and the connection on unmount', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { unmount } = renderHook(() => usePusherDelta([], create));
    unmount();
    expect(fake.channel.unbind_all).toHaveBeenCalledTimes(1);
    expect(fake.pusher.unsubscribe).toHaveBeenCalledWith('posts');
    expect(fake.pusher.disconnect).toHaveBeenCalledTimes(1);
  });
});
