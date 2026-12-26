import { describe, expect, it, vi } from 'vitest';
import { createClientRequestId, shouldIgnoreEcho } from './clientRequestId';
import { classifyUploadError } from './classifyUploadError';
import { UploadError } from '../../sprints/sprint-2-media-upload/uploadEvidence';

describe('createClientRequestId', () => {
  it('returns a UUID from crypto.randomUUID, different each time', () => {
    const a = createClientRequestId();
    const b = createClientRequestId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a).not.toBe(b);
  });

  it('delegates to crypto.randomUUID', () => {
    const spy = vi.spyOn(crypto, 'randomUUID').mockReturnValue('11111111-1111-4111-8111-111111111111');
    expect(createClientRequestId()).toBe('11111111-1111-4111-8111-111111111111');
    spy.mockRestore();
  });
});

describe('shouldIgnoreEcho', () => {
  const id = '11111111-1111-4111-8111-111111111111';

  it('ignores a broadcast that carries one of our pending client request ids', () => {
    expect(shouldIgnoreEcho({ clientRequestId: id }, new Set([id]))).toBe(true);
  });

  it('keeps broadcasts from other people, with another id or with no id', () => {
    expect(shouldIgnoreEcho({ clientRequestId: '22222222-2222-4222-8222-222222222222' }, new Set([id]))).toBe(false);
    expect(shouldIgnoreEcho({}, new Set([id]))).toBe(false);
    expect(shouldIgnoreEcho({ clientRequestId: id }, new Set())).toBe(false);
  });
});

describe('classifyUploadError', () => {
  it('retries network failures: fetch TypeError, upload errors without a status, 5xx, 408 and 429', () => {
    expect(classifyUploadError(new TypeError('Failed to fetch'))).toBe('retry');
    expect(classifyUploadError(new UploadError('put', 'Lỗi mạng khi tải ảnh lên'))).toBe('retry');
    for (const status of [500, 502, 503, 408, 429]) {
      expect(classifyUploadError(new UploadError('save', 'x', status)), String(status)).toBe('retry');
    }
  });

  it('drops requests that can never succeed: validation, 400, 401, 403, 404, 413', () => {
    expect(classifyUploadError(new UploadError('validate', 'Ảnh tối đa 5MB'))).toBe('drop');
    for (const status of [400, 401, 403, 404, 413]) {
      expect(classifyUploadError(new UploadError('sign', 'x', status)), String(status)).toBe('drop');
    }
  });

  it('drops unknown errors rather than retrying forever', () => {
    expect(classifyUploadError(new Error('bug'))).toBe('drop');
    expect(classifyUploadError('string')).toBe('drop');
  });
});
