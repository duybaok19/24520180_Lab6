import { describe, expect, it } from 'vitest';
import { StorySchema } from './types';

const validStory = {
  id: 's1',
  title: 'Diễn biến trận đấu hiệp 1',
  imageUrl: 'https://cdn.example.com/s1.jpg',
  verified: true,
  occurredAt: '2026-12-18T08:00:00.000Z',
};

describe('StorySchema', () => {
  it('accepts a valid story', () => {
    expect(StorySchema.safeParse(validStory).success).toBe(true);
  });

  it('rejects an empty title', () => {
    expect(StorySchema.safeParse({ ...validStory, title: '' }).success).toBe(false);
  });

  it('rejects an image url with a script scheme', () => {
    expect(StorySchema.safeParse({ ...validStory, imageUrl: 'javascript:alert(1)' }).success).toBe(false);
  });

  it('rejects a date that is not an ISO datetime', () => {
    expect(StorySchema.safeParse({ ...validStory, occurredAt: 'hôm qua' }).success).toBe(false);
  });

  it('rejects a story without the verified flag', () => {
    const rest: Record<string, unknown> = { ...validStory };
    delete rest.verified;
    expect(StorySchema.safeParse(rest).success).toBe(false);
  });
});
