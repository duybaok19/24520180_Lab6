import { describe, expect, it } from 'vitest';
import { PostModel } from './postModel.js';

describe('PostModel', () => {
  it('has a descending createdAt index for the feed', () => {
    const indexes = PostModel.schema.indexes();
    expect(indexes).toContainEqual([{ createdAt: -1 }, expect.anything()]);
    expect(indexes).not.toContainEqual([{ createdAt: 1 }, expect.anything()]);
  });

  it('turns on timestamps', () => {
    expect(PostModel.schema.get('timestamps')).toBe(true);
    expect(PostModel.schema.path('createdAt')).toBeDefined();
    expect(PostModel.schema.path('updatedAt')).toBeDefined();
  });

  it('requires authorUid, username, caption and mediaKey', () => {
    const error = new PostModel({}).validateSync();
    expect(Object.keys(error?.errors ?? {}).sort()).toEqual(['authorUid', 'caption', 'mediaKey', 'username']);
  });

  it('accepts a complete post', () => {
    const post = new PostModel({ authorUid: 'u1', username: 'minh', caption: 'Buổi tập', mediaKey: 'uploads/u1/a.png' });
    expect(post.validateSync()).toBeUndefined();
  });

  it('rejects a caption longer than 500 characters', () => {
    const post = new PostModel({ authorUid: 'u1', username: 'minh', caption: 'a'.repeat(501), mediaKey: 'k' });
    expect(post.validateSync()?.errors.caption).toBeDefined();
  });
});
