import { describe, expect, it, vi } from 'vitest';
import type { Post } from '../../types/post';
import { createInMemoryQueueStore, createOfflineQueue, type QueuedUpload } from './offlineQueue';

function item(id: string): QueuedUpload {
  return {
    clientRequestId: id,
    file: new File(['x'], `${id}.png`, { type: 'image/png' }),
    caption: `Bài ${id}`,
    username: 'binh',
    queuedAt: '2026-12-26T08:00:00.000Z',
  };
}

function post(id: string): Post {
  return {
    _id: `server-${id}`,
    authorUid: 'u1',
    username: 'binh',
    caption: `Bài ${id}`,
    mediaUrl: `https://cdn.example.com/${id}.png`,
    createdAt: '2026-12-26T08:00:00.000Z',
    clientRequestId: id,
  };
}

const networkDown = () => new TypeError('Failed to fetch');
const forbidden = () => Object.assign(new Error('forbidden'), { forbidden: true });

function setup(send: (queued: QueuedUpload) => Promise<Post>) {
  const store = createInMemoryQueueStore();
  const onSynced = vi.fn<(queued: QueuedUpload, created: Post) => void>();
  const onDropped = vi.fn<(queued: QueuedUpload) => void>();
  const queue = createOfflineQueue({
    store,
    send,
    shouldRetry: (error) => error instanceof TypeError,
    onSynced,
    onDropped,
  });
  return { store, queue, onSynced, onDropped };
}

describe('offline queue', () => {
  it('keeps queued uploads in the order they were added', async () => {
    const { queue } = setup(async () => post('x'));
    await queue.enqueue(item('a'));
    await queue.enqueue(item('b'));
    await queue.enqueue(item('c'));
    expect((await queue.list()).map((q) => q.clientRequestId)).toEqual(['a', 'b', 'c']);
  });

  it('does not store the same client request id twice', async () => {
    const { queue } = setup(async () => post('x'));
    await queue.enqueue(item('a'));
    await queue.enqueue(item('a'));
    expect(await queue.list()).toHaveLength(1);
  });

  it('flushes everything in order, removes sent items and reports each one', async () => {
    const sent: string[] = [];
    const { queue, onSynced } = setup(async (q) => {
      sent.push(q.clientRequestId);
      return post(q.clientRequestId);
    });
    await queue.enqueue(item('a'));
    await queue.enqueue(item('b'));
    await queue.flush();
    expect(sent).toEqual(['a', 'b']);
    expect(await queue.list()).toEqual([]);
    expect(onSynced.mock.calls.map(([q, created]) => [q.clientRequestId, created._id])).toEqual([
      ['a', 'server-a'],
      ['b', 'server-b'],
    ]);
  });

  it('stops at the first network failure and keeps that item and the ones behind it', async () => {
    const sent: string[] = [];
    const { queue, onSynced } = setup(async (q) => {
      sent.push(q.clientRequestId);
      if (q.clientRequestId === 'b') throw networkDown();
      return post(q.clientRequestId);
    });
    for (const id of ['a', 'b', 'c']) await queue.enqueue(item(id));
    await queue.flush();
    expect(sent).toEqual(['a', 'b']);
    expect((await queue.list()).map((q) => q.clientRequestId)).toEqual(['b', 'c']);
    expect(onSynced).toHaveBeenCalledTimes(1);
  });

  it('retries the kept items on the next flush', async () => {
    let online = false;
    const { queue, onSynced } = setup(async (q) => {
      if (!online) throw networkDown();
      return post(q.clientRequestId);
    });
    await queue.enqueue(item('a'));
    await queue.flush();
    expect(await queue.list()).toHaveLength(1);
    online = true;
    await queue.flush();
    expect(await queue.list()).toEqual([]);
    expect(onSynced).toHaveBeenCalledTimes(1);
  });

  it('drops an item the server will never accept and carries on with the next one', async () => {
    const { queue, onSynced, onDropped } = setup(async (q) => {
      if (q.clientRequestId === 'a') throw forbidden();
      return post(q.clientRequestId);
    });
    await queue.enqueue(item('a'));
    await queue.enqueue(item('b'));
    await queue.flush();
    expect(onDropped.mock.calls.map(([q]) => q.clientRequestId)).toEqual(['a']);
    expect(onSynced.mock.calls.map(([q]) => q.clientRequestId)).toEqual(['b']);
    expect(await queue.list()).toEqual([]);
  });

  it('runs one flush at a time: a second call while flushing shares the first and sends nothing twice', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const send = vi.fn(async (q: QueuedUpload) => {
      await gate;
      return post(q.clientRequestId);
    });
    const { queue } = setup(send);
    await queue.enqueue(item('a'));
    const first = queue.flush();
    const second = queue.flush();
    release();
    await Promise.all([first, second]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('can flush again after a flush has finished', async () => {
    const send = vi.fn(async (q: QueuedUpload) => post(q.clientRequestId));
    const { queue } = setup(send);
    await queue.enqueue(item('a'));
    await queue.flush();
    await queue.enqueue(item('b'));
    await queue.flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('does nothing and sends nothing for an empty queue', async () => {
    const send = vi.fn(async (q: QueuedUpload) => post(q.clientRequestId));
    const { queue } = setup(send);
    await queue.flush();
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps the item when the app crashes mid flush: it is only removed after a successful send', async () => {
    const { queue, store } = setup(async () => {
      expect(await store.list()).toHaveLength(1);
      return post('a');
    });
    await queue.enqueue(item('a'));
    await queue.flush();
    expect(await store.list()).toHaveLength(0);
  });
});
