import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StoriesStrip } from './StoriesStrip';
import type { StoryProps } from './types';

function makeStory(id: string, verified: boolean): StoryProps {
  return {
    id,
    title: `Diễn biến ${id}`,
    imageUrl: `https://cdn.example.com/${id}.jpg`,
    verified,
    occurredAt: '2026-12-18T08:00:00.000Z',
  };
}

describe('StoriesStrip', () => {
  it('renders each story as a button with an accessible name', () => {
    render(<StoriesStrip stories={[makeStory('a', true), makeStory('b', false)]} onSelect={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Xem diễn biến: Diễn biến a Đã xác minh' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xem diễn biến: Diễn biến b' })).toBeInTheDocument();
  });

  it('keeps every visible word inside the accessible name (WCAG 2.5.3 label in name)', () => {
    render(<StoriesStrip stories={[makeStory('a', true), makeStory('b', false)]} onSelect={() => undefined} />);
    for (const button of screen.getAllByRole('button')) {
      const visible = button.textContent ?? '';
      const name = button.getAttribute('aria-label') ?? '';
      // Lighthouse so cả cụm chữ hiển thị (đã chuẩn hóa khoảng trắng) với tên trợ năng, nên hai nhãn phải cách nhau bằng khoảng trắng.
      expect(visible).not.toMatch(/\S(?=Đã xác minh)/);
      expect(name, `${visible} / ${name}`).toContain(visible.replace(/\s+/g, ' ').trim());
    }
  });

  it('gives each button a 44px touch target (WCAG 2.5.5 and the European Accessibility Act)', () => {
    render(<StoriesStrip stories={[makeStory('a', true), makeStory('b', false)]} onSelect={() => undefined} />);
    for (const button of screen.getAllByRole('button')) expect(button).toHaveStyle({ minHeight: '44px', minWidth: '44px' });
  });

  it('marks only verified stories with text, not just colour', () => {
    render(<StoriesStrip stories={[makeStory('a', true), makeStory('b', false)]} onSelect={() => undefined} />);
    expect(screen.getAllByText('Đã xác minh')).toHaveLength(1);
  });

  it('calls onSelect with the clicked story', async () => {
    const onSelect = vi.fn();
    const story = makeStory('a', true);
    render(<StoriesStrip stories={[story]} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: /Diễn biến a/ }));
    expect(onSelect).toHaveBeenCalledWith(story);
  });

  it('is a labelled landmark region', () => {
    render(<StoriesStrip stories={[]} onSelect={() => undefined} />);
    expect(screen.getByRole('region', { name: 'Dòng sự việc' })).toBeInTheDocument();
  });
});
