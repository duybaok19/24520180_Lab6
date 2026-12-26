import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Post } from '../../types/post';
import { EvidencePostCard } from './EvidencePostCard';

const post: Post = {
  _id: 'p1',
  authorUid: 'uid-an',
  username: 'binh',
  caption: 'Ảnh chụp màn hình trận đấu',
  mediaUrl: 'https://cdn.example.com/p1.jpg',
  createdAt: '2026-12-18T08:00:00.000Z',
};

describe('EvidencePostCard', () => {
  it('shows author, caption and an image whose alt text is the caption', () => {
    render(<EvidencePostCard post={post} />);
    expect(screen.getByRole('heading', { name: 'binh' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: post.caption })).toHaveAttribute('src', post.mediaUrl);
  });

  it('has Like, Verify and Share as real buttons that name the post', () => {
    render(<EvidencePostCard post={post} />);
    expect(screen.getByRole('button', { name: `Thích: ${post.caption}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Xác minh: ${post.caption}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Chia sẻ: ${post.caption}` })).toBeInTheDocument();
  });

  it('toggles aria-pressed on Like independently of Verify', async () => {
    render(<EvidencePostCard post={post} />);
    const like = screen.getByRole('button', { name: /^Thích/ });
    const verify = screen.getByRole('button', { name: /^Xác minh/ });
    expect(like).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(like);
    expect(like).toHaveAttribute('aria-pressed', 'true');
    expect(verify).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(verify);
    expect(verify).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(like);
    expect(like).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onShare with the post and does not use aria-pressed for the share action', async () => {
    const onShare = vi.fn();
    render(<EvidencePostCard post={post} onShare={onShare} />);
    const share = screen.getByRole('button', { name: /^Chia sẻ/ });
    expect(share).not.toHaveAttribute('aria-pressed');
    await userEvent.click(share);
    expect(onShare).toHaveBeenCalledWith(post);
  });

  it('shows a busy state and blocks sharing while the post is still being uploaded', async () => {
    const onShare = vi.fn();
    render(<EvidencePostCard post={post} pending onShare={onShare} />);
    expect(screen.getByRole('article')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Đang đăng')).toBeInTheDocument();
    const share = screen.getByRole('button', { name: /^Chia sẻ/ });
    expect(share).toBeDisabled();
    await userEvent.click(share);
    expect(onShare).not.toHaveBeenCalled();
  });

  it('is not busy by default', () => {
    render(<EvidencePostCard post={post} />);
    expect(screen.getByRole('article')).not.toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('Đang đăng')).not.toBeInTheDocument();
  });

  it('shows a "Chờ đồng bộ" badge for a card that is saved offline, and disables Share (bonus 1)', () => {
    render(<EvidencePostCard post={post} queued />);
    expect(screen.getByText('Chờ đồng bộ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Chia sẻ: ${post.caption}` })).toBeDisabled();
    expect(screen.getByRole('article')).not.toHaveAttribute('aria-busy');
  });

  it('shows no sync badge for a normal card', () => {
    render(<EvidencePostCard post={post} />);
    expect(screen.queryByText('Chờ đồng bộ')).not.toBeInTheDocument();
  });
});
