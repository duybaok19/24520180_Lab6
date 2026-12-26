import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import type { UploadFn } from '../../sprints/sprint-2-media-upload/ImageUpload';
import { UploadError } from '../../sprints/sprint-2-media-upload/uploadEvidence';
import type { Post } from '../../types/post';
import { FeedApp } from './FeedApp';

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

function setup(upload: UploadFn, initial: Post[] = [makePost('a')]) {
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
