import { describe, expect, it } from 'vitest';
import { PostSchema } from './post';

const validPost = {
  _id: 'post-001',
  authorUid: 'uid-an',
  username: 'binh',
  caption: 'Bằng chứng số 1',
  mediaUrl: 'https://cdn.example.com/evidence/uid-an/1.jpg',
  createdAt: '2026-12-18T08:00:00.000Z',
};

describe('PostSchema', () => {
  it('accepts a valid post and keeps every field', () => {
    const result = PostSchema.safeParse(validPost);
    expect(result.success).toBe(true);
    expect(result.data).toEqual(validPost);
  });

  it.each(['_id', 'authorUid', 'username', 'caption', 'mediaUrl', 'createdAt'])(
    'rejects a post that is missing %s',
    (field) => {
      const { [field]: _removed, ...rest } = validPost as Record<string, string>;
      expect(_removed).toBeDefined();
      expect(PostSchema.safeParse(rest).success).toBe(false);
    },
  );

  it('rejects a media url that is not a url', () => {
    expect(PostSchema.safeParse({ ...validPost, mediaUrl: 'khong-phai-url' }).success).toBe(false);
  });

  it('rejects a media url with a script scheme', () => {
    expect(PostSchema.safeParse({ ...validPost, mediaUrl: 'javascript:alert(1)' }).success).toBe(false);
  });

  it('accepts http and https media urls only', () => {
    expect(PostSchema.safeParse({ ...validPost, mediaUrl: 'http://cdn.example.com/a.png' }).success).toBe(true);
    expect(PostSchema.safeParse({ ...validPost, mediaUrl: 'ftp://cdn.example.com/a.png' }).success).toBe(false);
  });

  it('rejects a createdAt that is not an ISO datetime', () => {
    expect(PostSchema.safeParse({ ...validPost, createdAt: 'hôm qua' }).success).toBe(false);
  });

  it('rejects fields that are not strings', () => {
    expect(PostSchema.safeParse({ ...validPost, caption: 123 }).success).toBe(false);
  });

  it('rejects data that is not an object', () => {
    expect(PostSchema.safeParse(null).success).toBe(false);
    expect(PostSchema.safeParse('post').success).toBe(false);
  });

  it('accepts an optional clientRequestId that must be a uuid (bonus 1)', () => {
    const id = '3f2b8c1e-6a4d-4e0b-9f57-1c2d3e4f5a6b';
    expect(PostSchema.safeParse({ ...validPost, clientRequestId: id }).data?.clientRequestId).toBe(id);
    expect(PostSchema.safeParse(validPost).success).toBe(true);
    expect(PostSchema.safeParse({ ...validPost, clientRequestId: 'abc' }).success).toBe(false);
  });
});
