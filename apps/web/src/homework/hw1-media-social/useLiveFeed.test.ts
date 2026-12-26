import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import type { Post } from '../../types/post';
import type { FeedItem } from './feedReducer';
import { useLiveFeed } from './useLiveFeed';

const idA = '11111111-1111-4111-8111-111111111111';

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

const mark = (status: FeedItem['status']) => (status === 'pending' ? '*' : status === 'queued' ? '~' : '');
const labels = (items: FeedItem[]) => items.map((i) => `${i.post._id}${mark(i.status)}`);

function setup(initial: Post[] = []) {
  const fake = makeFakePusher();
  const create = () => fake.pusher;
  const view = renderHook(() => useLiveFeed(initial, create));
  return { fake, ...view };
}

describe('useLiveFeed', () => {
  it('starts with the initial posts as confirmed items', () => {
    const { result } = setup([makePost('a')]);
    expect(labels(result.current.items)).toEqual(['a']);
  });

  it('adds live posts on top once, and ignores invalid payloads', () => {
    const { result, fake } = setup([makePost('a')]);
    act(() => {
      fake.emit(makePost('b'));
      fake.emit(makePost('b'));
      fake.emit({ _id: 'bad' });
    });
    expect(labels(result.current.items)).toEqual(['b', 'a']);
  });

  describe('submit (React 19 useOptimistic)', () => {
    it('shows the draft as pending while the task runs, then swaps in the real post', async () => {
      const { result } = setup([makePost('a')]);
      let finish: (post: Post) => void = () => undefined;
      let outcome: Promise<Post> = Promise.resolve(makePost('x'));
      act(() => {
        outcome = result.current.submit(makePost('draft', idA), () => new Promise<Post>((resolve) => (finish = resolve)));
      });
      expect(labels(result.current.items)).toEqual(['draft*', 'a']);
      await act(async () => {
        finish(makePost('real', idA));
        await outcome;
      });
      expect(labels(result.current.items)).toEqual(['real', 'a']);
    });

    it('resolves with the created post', async () => {
      const { result } = setup();
      let created: Post | undefined;
      await act(async () => {
        created = await result.current.submit(makePost('draft', idA), async () => makePost('real', idA));
      });
      expect(created?._id).toBe('real');
    });

    it('rolls the pending card back and rejects when the task fails', async () => {
      const { result } = setup([makePost('a')]);
      let error: unknown;
      await act(async () => {
        try {
          await result.current.submit(makePost('draft', idA), async () => {
            throw new Error('boom');
          });
        } catch (caught) {
          error = caught;
        }
      });
      expect((error as Error).message).toBe('boom');
      expect(labels(result.current.items)).toEqual(['a']);
    });

    it('stops ignoring a request id once its task has ended, so a broadcast after a lost response still appears', async () => {
      const { result, fake } = setup([makePost('a')]);
      await act(async () => {
        await result.current
          .submit(makePost('draft', idA), async () => {
            throw new Error('response lost');
          })
          .catch(() => undefined);
      });
      act(() => {
        fake.emit(makePost('real', idA));
      });
      expect(labels(result.current.items)).toEqual(['real', 'a']);
    });

    it('never shows the draft and the real post together, even right after the task resolved', async () => {
      const { result } = setup();
      const seen: string[][] = [];
      await act(async () => {
        const promise = result.current.submit(makePost('draft', idA), async () => makePost('real', idA));
        await promise;
        seen.push(labels(result.current.items));
      });
      expect(seen.flat().filter((l) => l.startsWith('draft') && seen.flat().includes('real'))).toEqual([]);
      expect(labels(result.current.items)).toEqual(['real']);
    });

    it('ignores the pusher echo of our own pending request, so the card is not doubled', async () => {
      const { result, fake } = setup();
      let finish: (post: Post) => void = () => undefined;
      let outcome: Promise<Post> = Promise.resolve(makePost('x'));
      act(() => {
        outcome = result.current.submit(makePost('draft', idA), () => new Promise<Post>((resolve) => (finish = resolve)));
      });
      act(() => {
        fake.emit(makePost('real', idA));
      });
      expect(labels(result.current.items)).toEqual(['draft*']);
      await act(async () => {
        finish(makePost('real', idA));
        await outcome;
      });
      expect(labels(result.current.items)).toEqual(['real']);
    });

    it('still shows broadcasts from other people while a request is pending', () => {
      const { result, fake } = setup();
      act(() => {
        void result.current.submit(makePost('draft', idA), () => new Promise<Post>(() => undefined)).catch(() => undefined);
      });
      act(() => {
        fake.emit(makePost('theirs', '22222222-2222-4222-8222-222222222222'));
        fake.emit(makePost('plain'));
      });
      expect(labels(result.current.items)).toEqual(['draft*', 'plain', 'theirs']);
    });

    it('stops ignoring the echo once the request is over', async () => {
      const { result, fake } = setup();
      await act(async () => {
        await result.current.submit(makePost('draft', idA), async () => makePost('real', idA));
      });
      act(() => {
        fake.emit(makePost('real', idA));
      });
      expect(labels(result.current.items)).toEqual(['real']);
    });
  });

  describe('offline queue marks', () => {
    it('markQueued keeps a queued card that survives after the task ended', async () => {
      const { result } = setup([makePost('a')]);
      await act(async () => {
        await result.current.submit(makePost('draft', idA), async () => {
          // Như FeedApp: lưu vào hàng đợi (có await) rồi mới đánh dấu, nên cập nhật nằm ngoài phạm vi transition.
          await Promise.resolve();
          result.current.markQueued(makePost('draft', idA));
          throw new Error('queued');
        }).catch(() => undefined);
      });
      expect(labels(result.current.items)).toEqual(['draft~', 'a']);
    });

    it('markSynced replaces the queued card with the real post', () => {
      const { result } = setup();
      act(() => {
        result.current.markQueued(makePost('draft', idA));
      });
      act(() => {
        result.current.markSynced(idA, makePost('real', idA));
      });
      expect(labels(result.current.items)).toEqual(['real']);
    });

    it('markDropped removes the queued card', () => {
      const { result } = setup();
      act(() => {
        result.current.markQueued(makePost('draft', idA));
        result.current.markDropped(idA);
      });
      expect(result.current.items).toEqual([]);
    });
  });

  it('cleans up channel, subscription and connection on unmount', () => {
    const { unmount, fake } = setup();
    unmount();
    expect(fake.channel.unbind_all).toHaveBeenCalledTimes(1);
    expect(fake.pusher.unsubscribe).toHaveBeenCalledWith('posts');
    expect(fake.pusher.disconnect).toHaveBeenCalledTimes(1);
  });
});
