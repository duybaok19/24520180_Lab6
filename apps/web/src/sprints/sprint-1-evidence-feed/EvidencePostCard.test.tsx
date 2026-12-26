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
});
