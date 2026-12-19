import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { Post } from '../../types/post';
import { PostList } from './PostList';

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

// React chỉ cảnh báo thiếu key MỘT lần cho mỗi component, nên phải theo dõi console.error
// trong MỌI test, nếu không cảnh báo sẽ bị test chạy trước "nuốt" mất.
let errorSpy: MockInstance<typeof console.error>;

beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  expect(errorSpy).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

describe('PostList', () => {
  it('renders one article per post in the given order', () => {
    render(<PostList posts={[makePost('a'), makePost('b'), makePost('c')]} />);
    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(3);
    expect(within(articles[0] as HTMLElement).getByText('Bài a')).toBeInTheDocument();
    expect(within(articles[2] as HTMLElement).getByText('Bài c')).toBeInTheDocument();
  });

  it('shows the author and uses the caption as the image alt text', () => {
    render(<PostList posts={[makePost('a', 'Khoảnh khắc quan trọng')]} />);
    expect(screen.getByText('binh')).toBeInTheDocument();
    const image = screen.getByAltText('Khoảnh khắc quan trọng');
    expect(image).toHaveAttribute('src', 'https://cdn.example.com/a.jpg');
    expect(image).toHaveAttribute('loading', 'lazy');
  });

  it('shows an empty message when there are no posts', () => {
    render(<PostList posts={[]} />);
    expect(screen.getByText('Chưa có bằng chứng nào')).toBeInTheDocument();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('uses real buttons, one like button per post', () => {
    render(<PostList posts={[makePost('a'), makePost('b')]} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(buttons.every((button) => button.tagName === 'BUTTON')).toBe(true);
  });

  it('gives the like button a name and an aria-pressed state', () => {
    render(<PostList posts={[makePost('a', 'Cú sút đẹp')]} />);
    const button = screen.getByRole('button', { name: 'Thích Cú sút đẹp' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('toggles the like state on click', async () => {
    const user = userEvent.setup();
    render(<PostList posts={[makePost('a', 'Cú sút đẹp')]} />);
    const button = screen.getByRole('button', { name: 'Thích Cú sút đẹp' });
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps like state separate for each post', async () => {
    const user = userEvent.setup();
    render(<PostList posts={[makePost('a', 'Một'), makePost('b', 'Hai')]} />);
    await user.click(screen.getByRole('button', { name: 'Thích Một' }));
    expect(screen.getByRole('button', { name: 'Thích Một' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Thích Hai' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps the like state of existing posts when a new post arrives on top', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<PostList posts={[makePost('a', 'Một')]} />);
    await user.click(screen.getByRole('button', { name: 'Thích Một' }));
    rerender(<PostList posts={[makePost('b', 'Mới'), makePost('a', 'Một')]} />);
    expect(screen.getByRole('button', { name: 'Thích Một' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Thích Mới' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('renders a list of posts without any React warning', () => {
    render(<PostList posts={[makePost('a'), makePost('b')]} />);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('does not call console.log while rendering or clicking', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const user = userEvent.setup();
    render(<PostList posts={[makePost('a', 'Một')]} />);
    await user.click(screen.getByRole('button', { name: 'Thích Một' }));
    expect(logSpy).not.toHaveBeenCalled();
  });
});
