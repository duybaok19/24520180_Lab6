import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES, signRequestSchema } from './signRequestSchema.js';

const head = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]).toString('base64');

describe('signRequestSchema', () => {
  it('accepts jpeg, png and webp', () => {
    for (const contentType of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(signRequestSchema.safeParse({ contentType, size: 1000, head }).success).toBe(true);
    }
  });

  it('rejects other content types', () => {
    for (const contentType of ['image/gif', 'image/svg+xml', 'text/html', 'application/pdf', '']) {
      expect(signRequestSchema.safeParse({ contentType, size: 1000, head }).success).toBe(false);
    }
  });

  it('exposes a 5 MB limit', () => {
    expect(MAX_UPLOAD_BYTES).toBe(5 * 1024 * 1024);
  });

  it('accepts the exact limit and rejects one byte more', () => {
    expect(signRequestSchema.safeParse({ contentType: 'image/png', size: MAX_UPLOAD_BYTES, head }).success).toBe(true);
    expect(signRequestSchema.safeParse({ contentType: 'image/png', size: MAX_UPLOAD_BYTES + 1, head }).success).toBe(false);
  });

  it('rejects zero, negative, fractional and non numeric sizes', () => {
    for (const size of [0, -1, 1.5, '1000', null, Number.NaN]) {
      expect(signRequestSchema.safeParse({ contentType: 'image/png', size, head }).success).toBe(false);
    }
  });

  it('rejects missing fields', () => {
    expect(signRequestSchema.safeParse({ size: 10 }).success).toBe(false);
    expect(signRequestSchema.safeParse({ contentType: 'image/png' }).success).toBe(false);
    expect(signRequestSchema.safeParse({ contentType: 'image/png', size: 10 }).success).toBe(false);
  });

  it('requires head to be base64 of at most 32 bytes', () => {
    const tooLong = Buffer.alloc(33).toString('base64');
    for (const bad of ['', 'not base64 !!', tooLong, 123, null]) {
      expect(signRequestSchema.safeParse({ contentType: 'image/png', size: 10, head: bad }).success).toBe(false);
    }
    const max = Buffer.alloc(32).toString('base64');
    expect(signRequestSchema.safeParse({ contentType: 'image/png', size: 10, head: max }).success).toBe(true);
  });
});
