import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import type { Post } from '../../types/post';
import { useLiveFeed } from './useLiveFeed';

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

const labels = (items: { post: Post; pending: boolean }[]) => items.map((i) => `${i.post._id}${i.pending ? '*' : ''}`);

describe('useLiveFeed', () => {
  it('starts with the initial posts as confirmed items', () => {
    const fake = makeFakePusher();
    const { result } = renderHook(() => useLiveFeed([makePost('a')], () => fake.pusher));
    expect(labels(result.current.items)).toEqual(['a']);
  });

  it('adds live posts on top once, and ignores invalid payloads', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { result } = renderHook(() => useLiveFeed([makePost('a')], create));
    act(() => {
      fake.emit(makePost('b'));
      fake.emit(makePost('b'));
      fake.emit({ _id: 'bad' });
    });
    expect(labels(result.current.items)).toEqual(['b', 'a']);
  });

  it('supports the optimistic cycle: pending, then confirmed in place', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { result } = renderHook(() => useLiveFeed([makePost('a')], create));
    act(() => {
      result.current.addPending('tmp-1', makePost('draft'));
    });
    expect(labels(result.current.items)).toEqual(['tmp-1*', 'a']);
    act(() => {
      result.current.confirm('tmp-1', makePost('real'));
    });
    expect(labels(result.current.items)).toEqual(['real', 'a']);
  });

  it('rolls back a failed upload', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { result } = renderHook(() => useLiveFeed([], create));
    act(() => {
      result.current.addPending('tmp-1', makePost('draft'));
      result.current.fail('tmp-1');
    });
    expect(result.current.items).toEqual([]);
  });

  it('does not duplicate when pusher delivers the real post before the confirmation', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { result } = renderHook(() => useLiveFeed([], create));
    act(() => {
      result.current.addPending('tmp-1', makePost('draft'));
      fake.emit(makePost('real'));
      result.current.confirm('tmp-1', makePost('real'));
    });
    expect(labels(result.current.items)).toEqual(['real']);
  });

  it('cleans up channel, subscription and connection on unmount', () => {
    const fake = makeFakePusher();
    const create = () => fake.pusher;
    const { unmount } = renderHook(() => useLiveFeed([], create));
    unmount();
    expect(fake.channel.unbind_all).toHaveBeenCalledTimes(1);
    expect(fake.pusher.unsubscribe).toHaveBeenCalledWith('posts');
    expect(fake.pusher.disconnect).toHaveBeenCalledTimes(1);
  });
});
