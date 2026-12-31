import { describe, expect, it, vi } from 'vitest';
import { serializePost } from '../../sprints/sprint-2-signed-upload/postsRouter.js';
import {
  startPostChangeListener,
  type PostChangeEvent,
  type PostChangeIssue,
  type PostChangeStream,
} from './postChangeStream.js';

const CDN = 'https://cdn.example.test';
const UUID = '0b0a8f5e-6a0e-4d8e-9a53-2c3f5a1d7b11';

function doc(over: Record<string, unknown> = {}) {
  return {
    _id: { toString: () => 'p1' },
    authorUid: 'user-1',
    username: 'mandan_fan',
    caption: 'Chiến thắng 2-1',
    mediaKey: 'uploads/user-1/a.png',
    createdAt: new Date('2026-12-18T08:00:00.000Z'),
    ...over,
  };
}

function insert(id: string, ...rest: [unknown?]): PostChangeEvent {
  // Truyền tường minh undefined nghĩa là "không có fullDocument", khác với không truyền.
  return { _id: { token: id }, operationType: 'insert', fullDocument: rest.length > 0 ? rest[0] : doc() };
}

/** Một stream giả: phát các sự kiện cho trước rồi kết thúc (hoặc ném lỗi / chờ đến khi đóng). */
function fakeStream(events: PostChangeEvent[], end: 'finish' | { error: Error } | 'hang' = 'finish') {
  let release: () => void = () => undefined;
  const closed = new Promise<void>((resolve) => {
    release = resolve;
  });
  const close = vi.fn(async () => {
    release();
  });
  const stream: PostChangeStream = {
    close,
    async *[Symbol.asyncIterator]() {
      for (const event of events) yield event;
      if (typeof end === 'object') throw end.error;
      if (end === 'hang') await closed;
    },
  };
  return { stream, close };
}

async function until(predicate: () => boolean) {
  for (let i = 0; i < 200 && !predicate(); i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  if (!predicate()) throw new Error('condition not reached');
}

function setup(streams: Array<PostChangeStream | Error>, over: { publish?: (p: unknown) => Promise<void> } = {}) {
  const queue = [...streams];
  const open = vi.fn(async (_resumeAfter: unknown) => {
    const next = queue.shift();
    if (!next) return fakeStream([], 'hang').stream;
    if (next instanceof Error) throw next;
    return next;
  });
  const publish = vi.fn(over.publish ?? (async () => undefined));
  const issues: PostChangeIssue[] = [];
  const sleeps: number[] = [];
  const sleep = vi.fn(async (ms: number, _signal?: AbortSignal) => {
    sleeps.push(ms);
  });
  const listener = startPostChangeListener({ open, publish, cdnBaseUrl: CDN, onIssue: (i) => issues.push(i), sleep });
  return { listener, open, publish, issues, sleeps, sleep };
}

describe('startPostChangeListener', () => {
  it('publishes an insert as exactly the JSON the REST API returns', async () => {
    const { stream } = fakeStream([insert('t1', doc({ clientRequestId: UUID }))], 'hang');
    const { listener, publish } = setup([stream]);
    await until(() => publish.mock.calls.length === 1);
    await listener.stop();
    const expected = serializePost(
      { _id: 'p1', authorUid: 'user-1', username: 'mandan_fan', caption: 'Chiến thắng 2-1', mediaKey: 'uploads/user-1/a.png', clientRequestId: UUID, createdAt: new Date('2026-12-18T08:00:00.000Z') },
      CDN,
    );
    expect(publish).toHaveBeenCalledWith(expected);
    expect(publish.mock.calls[0]?.[0]).toEqual({
      _id: 'p1',
      authorUid: 'user-1',
      username: 'mandan_fan',
      caption: 'Chiến thắng 2-1',
      mediaUrl: 'https://cdn.example.test/uploads/user-1/a.png',
      clientRequestId: UUID,
      createdAt: '2026-12-18T08:00:00.000Z',
    });
  });

  it('leaves clientRequestId out when the post has none, and trims slashes of the CDN url', async () => {
    const { stream } = fakeStream([insert('t1')], 'hang');
    const queue = [stream];
    const publish = vi.fn(async (_payload: unknown) => undefined);
    const listener = startPostChangeListener({
      open: async () => queue.shift() ?? fakeStream([], 'hang').stream,
      publish,
      cdnBaseUrl: `${CDN}//`,
      onIssue: () => undefined,
      sleep: async () => undefined,
    });
    await until(() => publish.mock.calls.length === 1);
    await listener.stop();
    const payload = publish.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('clientRequestId');
    expect(payload.mediaUrl).toBe('https://cdn.example.test/uploads/user-1/a.png');
  });

  it.each(['update', 'replace', 'delete', 'invalidate'])('ignores %s events', async (operationType) => {
    const { stream } = fakeStream([{ _id: { token: 'x' }, operationType, fullDocument: doc() }, insert('t2')], 'hang');
    const { listener, publish } = setup([stream]);
    await until(() => publish.mock.calls.length === 1);
    await listener.stop();
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no fullDocument', undefined],
    ['null document', null],
    ['no caption', doc({ caption: undefined })],
    ['empty caption', doc({ caption: '' })],
    ['empty username', doc({ username: '' })],
    ['no authorUid', doc({ authorUid: undefined })],
    ['empty media key', doc({ mediaKey: '' })],
    ['createdAt not a date', doc({ createdAt: 'yesterday' })],
    ['createdAt invalid date', doc({ createdAt: new Date('nope') })],
    ['clientRequestId not a uuid', doc({ clientRequestId: 'abc' })],
    ['no _id', doc({ _id: undefined })],
  ])('drops a broken document (%s), reports it without the content, and keeps going', async (_name, broken) => {
    const { stream } = fakeStream([insert('bad', broken), insert('good')], 'hang');
    const { listener, publish, issues } = setup([stream]);
    await until(() => publish.mock.calls.length === 1);
    await listener.stop();
    expect(publish).toHaveBeenCalledTimes(1);
    expect(issues).toEqual([{ code: 'invalid_document' }]);
  });

  it('reports a failed publish, skips that event, and keeps listening', async () => {
    const { stream } = fakeStream([insert('t1', doc({ _id: 'a' })), insert('t2', doc({ _id: 'b' }))], 'hang');
    let calls = 0;
    const { listener, publish, issues } = setup([stream], {
      publish: async () => {
        calls += 1;
        if (calls === 1) throw new Error('pusher says key=SECRET123');
      },
    });
    await until(() => publish.mock.calls.length === 2);
    await listener.stop();
    expect(issues).toEqual([{ code: 'publish_failed' }]);
    expect(JSON.stringify(issues)).not.toContain('SECRET123');
  });

  it('reopens after a stream error from the resume token of the last event, with growing waits', async () => {
    const first = fakeStream([insert('t1', doc({ _id: 'a' }))], { error: new Error('mongodb://user:hunter2@host exploded') });
    const second = fakeStream([insert('t2', doc({ _id: 'b' }))], { error: new Error('again') });
    const third = fakeStream([], 'hang');
    const { listener, open, publish, issues, sleeps } = setup([first.stream, second.stream, third.stream]);
    await until(() => open.mock.calls.length === 3);
    await listener.stop();
    expect(open.mock.calls.map((c) => c[0])).toEqual([undefined, { token: 't1' }, { token: 't2' }]);
    expect(publish).toHaveBeenCalledTimes(2);
    // Sau mỗi sự kiện nhận được, thời gian chờ về 1s.
    expect(sleeps).toEqual([1000, 1000]);
    expect(issues).toEqual([
      { code: 'stream_error', name: 'Error' },
      { code: 'stream_error', name: 'Error' },
    ]);
    expect(JSON.stringify(issues)).not.toContain('hunter2');
  });

  it('moves the resume token forward on events it ignores too', async () => {
    const first = fakeStream([{ _id: { token: 'u1' }, operationType: 'update', fullDocument: doc() }], { error: new Error('down') });
    const { listener, open } = setup([first.stream, fakeStream([], 'hang').stream]);
    await until(() => open.mock.calls.length === 2);
    await listener.stop();
    expect(open.mock.calls[1]?.[0]).toEqual({ token: 'u1' });
  });

  it('doubles the wait while nothing succeeds, up to 30 seconds', async () => {
    const failures = Array.from({ length: 8 }, () => new Error('down'));
    const { listener, open, sleeps } = setup([...failures, fakeStream([], 'hang').stream]);
    await until(() => open.mock.calls.length === 9);
    await listener.stop();
    expect(sleeps).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
  });

  it('treats a stream that simply ends like an error and reopens it', async () => {
    const first = fakeStream([insert('t1')], 'finish');
    const { listener, open, issues } = setup([first.stream, fakeStream([], 'hang').stream]);
    await until(() => open.mock.calls.length === 2);
    await listener.stop();
    expect(open.mock.calls[1]?.[0]).toEqual({ token: 't1' });
    expect(issues).toEqual([{ code: 'stream_error', name: 'StreamEnded' }]);
  });

  it('stop() closes the open stream and stops reopening', async () => {
    const hanging = fakeStream([], 'hang');
    const { listener, open, sleep } = setup([hanging.stream]);
    await until(() => open.mock.calls.length === 1);
    await listener.stop();
    expect(hanging.close).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(open).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    await expect(listener.stop()).resolves.toBeUndefined();
  });

  it('stop() cancels a wait in progress', async () => {
    const queue: Array<PostChangeStream | Error> = [new Error('down')];
    const open = vi.fn(async () => {
      const next = queue.shift();
      if (next instanceof Error) throw next;
      return fakeStream([], 'hang').stream;
    });
    let seenSignal: AbortSignal | undefined;
    const sleep = (_ms: number, signal?: AbortSignal) =>
      new Promise<void>((resolve) => {
        seenSignal = signal;
        signal?.addEventListener('abort', () => resolve());
      });
    const listener = startPostChangeListener({ open, publish: async () => undefined, cdnBaseUrl: CDN, onIssue: () => undefined, sleep });
    await until(() => seenSignal !== undefined);
    await listener.stop();
    expect(seenSignal?.aborted).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('stop() while open() is still in flight closes the stream that arrives afterwards', async () => {
    const hanging = fakeStream([], 'hang');
    let resolveOpen: (stream: PostChangeStream) => void = () => undefined;
    const open = vi.fn(() => new Promise<PostChangeStream>((resolve) => {
      resolveOpen = resolve;
    }));
    const listener = startPostChangeListener({ open, publish: async () => undefined, cdnBaseUrl: CDN, onIssue: () => undefined, sleep: async () => undefined });
    await until(() => open.mock.calls.length === 1);
    const stopping = listener.stop();
    resolveOpen(hanging.stream);
    await stopping;
    expect(hanging.close).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('stop() waits for a publish that is already in flight', async () => {
    const { stream } = fakeStream([insert('t1')], 'hang');
    let finishPublish: () => void = () => undefined;
    const { listener, publish } = setup([stream], {
      publish: () =>
        new Promise<void>((resolve) => {
          finishPublish = resolve;
        }),
    });
    await until(() => publish.mock.calls.length === 1);
    let stopped = false;
    const stopping = listener.stop().then(() => {
      stopped = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(stopped).toBe(false);
    finishPublish();
    await stopping;
    expect(stopped).toBe(true);
  });

  it('does not publish an event that arrives after stop() was called', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const stream: PostChangeStream = {
      close: async () => release(),
      async *[Symbol.asyncIterator]() {
        await gate;
        yield insert('late');
      },
    };
    const { listener, publish, open } = setup([stream]);
    await until(() => open.mock.calls.length === 1);
    await listener.stop();
    expect(publish).not.toHaveBeenCalled();
  });
});
