import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES, signRequestSchema } from './signRequestSchema.js';

describe('signRequestSchema', () => {
  it('accepts jpeg, png and webp', () => {
    for (const contentType of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(signRequestSchema.safeParse({ contentType, size: 1000 }).success).toBe(true);
    }
  });

  it('rejects other content types', () => {
    for (const contentType of ['image/gif', 'image/svg+xml', 'text/html', 'application/pdf', '']) {
      expect(signRequestSchema.safeParse({ contentType, size: 1000 }).success).toBe(false);
    }
  });

  it('exposes a 5 MB limit', () => {
    expect(MAX_UPLOAD_BYTES).toBe(5 * 1024 * 1024);
  });

  it('accepts the exact limit and rejects one byte more', () => {
    expect(signRequestSchema.safeParse({ contentType: 'image/png', size: MAX_UPLOAD_BYTES }).success).toBe(true);
    expect(signRequestSchema.safeParse({ contentType: 'image/png', size: MAX_UPLOAD_BYTES + 1 }).success).toBe(false);
  });

  it('rejects zero, negative, fractional and non numeric sizes', () => {
    for (const size of [0, -1, 1.5, '1000', null, Number.NaN]) {
      expect(signRequestSchema.safeParse({ contentType: 'image/png', size }).success).toBe(false);
    }
  });

  it('rejects missing fields', () => {
    expect(signRequestSchema.safeParse({ size: 10 }).success).toBe(false);
    expect(signRequestSchema.safeParse({ contentType: 'image/png' }).success).toBe(false);
  });
});
