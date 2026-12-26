import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { PusherLike } from '../../exercises/ex0-2-feed-delta/useSocialFeed';
import type { Post } from '../../types/post';
import { PostStream } from './PostStream';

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

// React chỉ cảnh báo thiếu key một lần cho mỗi component, nên theo dõi console.error trong mọi test.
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

describe('PostStream', () => {
  it('shows an empty message when there are no posts', () => {
    const fake = makeFakePusher();
    render(<PostStream initialPosts={[]} createPusher={() => fake.pusher} />);
    expect(screen.getByText('Chưa có bằng chứng nào')).toBeInTheDocument();
  });

  it('renders one card per initial post', () => {
    const fake = makeFakePusher();
    render(<PostStream initialPosts={[makePost('a'), makePost('b')]} createPusher={() => fake.pusher} />);
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('puts a live post on top and does not duplicate it', () => {
    const fake = makeFakePusher();
    const createPusher = () => fake.pusher;
    render(<PostStream initialPosts={[makePost('a')]} createPusher={createPusher} />);
    act(() => {
      fake.emit(makePost('b'));
      fake.emit(makePost('b'));
    });
    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(2);
    expect(articles[0]).toHaveTextContent('Bài b');
  });
});
