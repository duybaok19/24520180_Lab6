import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import { UploadError } from '../../sprints/sprint-2-media-upload/uploadEvidence';
import { createInMemoryQueueStore, type QueuedUpload, type QueueStore } from '../../bonus/bonus1-offline/offlineQueue';
import type { Post } from '../../types/post';
import { FeedApp, type ClientUploadFn } from './FeedApp';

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

let errorSpy: MockInstance<typeof console.error>;
beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  expect(errorSpy).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

function makeFakePusher() {
  let handler: (data: unknown) => void = () => undefined;
  const pusher: PusherLike = {
    subscribe: () => ({
      bind: (_event: string, callback: (data: unknown) => void) => {
        handler = callback;
      },
      unbind_all: () => undefined,
    }),
    unsubscribe: () => undefined,
    disconnect: () => undefined,
  };
  return { pusher, emit: (data: unknown) => handler(data) };
}

function setup(upload: ClientUploadFn, initial: Post[] = [makePost('a')], offline?: { store: QueueStore; send: (q: QueuedUpload) => Promise<Post> }) {
  const fake = makeFakePusher();
  const createPusher = () => fake.pusher;
  const revoke = vi.fn();
  render(
    <FeedApp
      initialPosts={initial}
      stories={[]}
      createPusher={createPusher}
      upload={upload}
      username="binh"
      createPreviewUrl={() => 'https://preview.example.test/blob'}
      revokePreviewUrl={revoke}
      {...(offline ? { offline } : {})}
    />,
  );
  return { fake, revoke };
}

async function submit(caption = 'Bằng chứng mới') {
  await userEvent.type(screen.getByLabelText('Chú thích'), caption);
  await userEvent.upload(screen.getByLabelText('Ảnh bằng chứng'), new File(['x'], 'a.png', { type: 'image/png' }));
  await userEvent.click(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
}

describe('FeedApp', () => {
  it('shows the new post immediately as pending, with the preview image', async () => {
    let finish: (post: Post) => void = () => undefined;
    setup(() => new Promise<Post>((resolve) => (finish = resolve)));
    await submit();
    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(2);
    const first = articles[0] as HTMLElement;
    expect(first).toHaveAttribute('aria-busy', 'true');
    expect(within(first).getByText('Bằng chứng mới')).toBeInTheDocument();
    expect(within(first).getByRole('img')).toHaveAttribute('src', 'https://preview.example.test/blob');
    await act(async () => {
      finish(makePost('real', 'Bằng chứng mới'));
    });
  });

  it('replaces the pending card with the real post and releases the preview', async () => {
    const { revoke } = setup(async () => makePost('real', 'Bằng chứng mới'));
    await submit();
    const articles = await screen.findAllByRole('article');
    expect(articles).toHaveLength(2);
    expect(articles[0]).not.toHaveAttribute('aria-busy', 'true');
    expect(within(articles[0] as HTMLElement).getByRole('img')).toHaveAttribute('src', 'https://cdn.example.com/real.jpg');
    expect(revoke).toHaveBeenCalledWith('https://preview.example.test/blob');
  });

  it('removes the pending card and shows the error when the upload fails', async () => {
    const { revoke } = setup(async () => {
      throw new UploadError('sign', 'Server answered 401', 401);
    });
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Cần đăng nhập lại');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(revoke).toHaveBeenCalledWith('https://preview.example.test/blob');
  });

  it('does not show the post twice when pusher delivers it before the upload answers', async () => {
    let finish: (post: Post) => void = () => undefined;
    const { fake } = setup(() => new Promise<Post>((resolve) => (finish = resolve)));
    await submit();
    act(() => {
      fake.emit(makePost('real', 'Bằng chứng mới'));
    });
    await act(async () => {
      finish(makePost('real', 'Bằng chứng mới'));
    });
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('puts live posts from pusher on top', () => {
    const { fake } = setup(async () => makePost('x'));
    act(() => {
      fake.emit(makePost('live'));
    });
    const articles = screen.getAllByRole('article');
    expect(within(articles[0] as HTMLElement).getByText('Bài live')).toBeInTheDocument();
  });

  it('has a heading and landmark structure', () => {
    setup(async () => makePost('x'));
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

describe('FeedApp offline mode (bonus 1)', () => {
  const networkDown = () => new TypeError('Failed to fetch');
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  beforeEach(() => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  });

  function goOnline() {
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
  }

  it('sends a fresh clientRequestId with every upload', async () => {
    const upload = vi.fn<ClientUploadFn>(async ({ clientRequestId }) => makePost('real', 'Bằng chứng mới'));
    setup(upload);
    await submit();
    await screen.findAllByRole('article');
    expect(upload.mock.calls[0]?.[0].clientRequestId).toMatch(uuid);
  });

  it('sends only one upload when the submit button is double clicked', async () => {
    const upload = vi.fn<ClientUploadFn>(async () => makePost('real', 'Bằng chứng mới'));
    setup(upload);
    await userEvent.type(screen.getByLabelText('Chú thích'), 'Bằng chứng mới');
    await userEvent.upload(screen.getByLabelText('Ảnh bằng chứng'), new File(['x'], 'a.png', { type: 'image/png' }));
    await userEvent.dblClick(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
    await screen.findAllByRole('article');
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('keeps the card with a "Chờ đồng bộ" badge and stores the request when the network is down', async () => {
    const store = createInMemoryQueueStore();
    const upload = vi.fn<ClientUploadFn>(async () => {
      throw networkDown();
    });
    const { revoke } = setup(upload, [makePost('a')], { store, send: async () => makePost('x') });
    await submit();
    expect(await screen.findByText('Chờ đồng bộ')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('Đã lưu, sẽ tự gửi khi có mạng');
    const stored = await store.list();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.clientRequestId).toBe(upload.mock.calls[0]?.[0].clientRequestId);
    expect(stored[0]?.caption).toBe('Bằng chứng mới');
    expect(revoke).not.toHaveBeenCalled();
  });

  it('behaves as before (card removed, error shown) when offline support is not configured', async () => {
    setup(async () => {
      throw networkDown();
    });
    await submit();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.queryByText('Chờ đồng bộ')).not.toBeInTheDocument();
  });

  it('does not queue an upload that the server rejected for good (401)', async () => {
    const store = createInMemoryQueueStore();
    setup(
      async () => {
        throw new UploadError('sign', 'Server answered 401', 401);
      },
      [makePost('a')],
      { store, send: async () => makePost('x') },
    );
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Cần đăng nhập lại');
    expect(await store.list()).toEqual([]);
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('replays the queued upload with the same clientRequestId when the browser goes online, then shows the real post once', async () => {
    const store = createInMemoryQueueStore();
    const send = vi.fn(async (queued: QueuedUpload): Promise<Post> => ({ ...makePost('server-1'), clientRequestId: queued.clientRequestId }));
    const upload = vi.fn<ClientUploadFn>(async () => {
      throw networkDown();
    });
    const { revoke } = setup(upload, [makePost('a')], { store, send: async () => makePost('x') });
    await submit();
    expect(await screen.findByText('Chờ đồng bộ')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('Đã lưu, sẽ tự gửi khi có mạng');
    const stored = await store.list();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.clientRequestId).toBe(upload.mock.calls[0]?.[0].clientRequestId);
    expect(stored[0]?.caption).toBe('Bằng chứng mới');
    expect(revoke).not.toHaveBeenCalled();
  });

  it('behaves as before (card removed, error shown) when offline support is not configured', async () => {
    setup(async () => {
      throw networkDown();
    });
    await submit();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.queryByText('Chờ đồng bộ')).not.toBeInTheDocument();
  });

  it('does not queue an upload that the server rejected for good (401)', async () => {
    const store = createInMemoryQueueStore();
    setup(
      async () => {
        throw new UploadError('sign', 'Server answered 401', 401);
      },
      [makePost('a')],
      { store, send: async () => makePost('x') },
    );
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Cần đăng nhập lại');
    expect(await store.list()).toEqual([]);
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('replays the queued upload with the same clientRequestId when the browser goes online, then shows the real post once', async () => {
    const store = createInMemoryQueueStore();
    const send = vi.fn(async (queued: QueuedUpload) => makePost('server-1', 'Bằng chứng mới').clientRequestId === undefined
      ? { ...makePost('server-1', 'Bằng chứng mới'), clientRequestId: queued.clientRequestId }
      : makePost('server-1'));
    const upload = vi.fn<ClientUploadFn>(async () => {
      throw networkDown();
    });
    const { revoke } = setup(upload, [makePost('a')], { store, send });
    await submit();
    await screen.findByText('Chờ đồng bộ');
    goOnline();
    await waitFor(() => expect(screen.queryByText('Chờ đồng bộ')).not.toBeInTheDocument());
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0].clientRequestId).toBe(upload.mock.calls[0]?.[0].clientRequestId);
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByText('Bài server-1')).toBeInTheDocument();
    expect(await store.list()).toEqual([]);
    expect(revoke).toHaveBeenCalledWith('https://preview.example.test/blob');
  });

  it('keeps the badge while the network is still down after the online event', async () => {
    const store = createInMemoryQueueStore();
    const send = vi.fn(async (): Promise<Post> => {
      throw networkDown();
    });
    setup(
      async () => {
        throw networkDown();
      },
      [makePost('a')],
      { store, send },
    );
    await submit();
    await screen.findByText('Chờ đồng bộ');
    goOnline();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(screen.getByText('Chờ đồng bộ')).toBeInTheDocument();
    expect(await store.list()).toHaveLength(1);
  });

  it('removes the card and tells the user when the server refuses a queued upload for good', async () => {
    const store = createInMemoryQueueStore();
    const send = vi.fn(async (): Promise<Post> => {
      throw new UploadError('save', 'Server answered 403', 403);
    });
    setup(
      async () => {
        throw networkDown();
      },
      [makePost('a')],
      { store, send },
    );
    await submit();
    await screen.findByText('Chờ đồng bộ');
    goOnline();
    expect(await screen.findByRole('alert')).toHaveTextContent('bị từ chối');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(await store.list()).toEqual([]);
  });

  it('shows uploads that were saved before a reload as queued cards and syncs them', async () => {
    const store = createInMemoryQueueStore();
    const id = '11111111-1111-4111-8111-111111111111';
    await store.add({
      clientRequestId: id,
      file: new File(['x'], 'cu.png', { type: 'image/png' }),
      caption: 'Lưu từ lần trước',
      username: 'binh',
      queuedAt: '2026-12-26T08:00:00.000Z',
    });
    const send = vi.fn(async (): Promise<Post> => ({ ...makePost('server-9', 'Lưu từ lần trước'), clientRequestId: id }));
    setup(async () => makePost('x'), [makePost('a')], { store, send });
    expect(await screen.findByText('Chờ đồng bộ')).toBeInTheDocument();
    expect(screen.getByText('Lưu từ lần trước')).toBeInTheDocument();
    goOnline();
    await waitFor(() => expect(screen.queryByText('Chờ đồng bộ')).not.toBeInTheDocument());
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });
});
