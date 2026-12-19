import { S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';
import { buildObjectKey, createS3Signer } from './presign.js';

// Thông tin giả chỉ dùng để ký cục bộ, không có kết nối mạng.
function fakeClient(): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: 'https://storage.example.test',
    forcePathStyle: true,
    credentials: { accessKeyId: 'TESTKEYID', secretAccessKey: 'testsecret' },
  });
}

describe('buildObjectKey', () => {
  it('places the object under the uid folder with an extension from the content type', () => {
    expect(buildObjectKey('user-1', 'image/png')).toMatch(/^uploads\/user-1\/[0-9a-f-]{36}\.png$/);
    expect(buildObjectKey('user-1', 'image/jpeg')).toMatch(/\.jpg$/);
    expect(buildObjectKey('user-1', 'image/webp')).toMatch(/\.webp$/);
  });

  it('creates a different key every time', () => {
    expect(buildObjectKey('u', 'image/png')).not.toBe(buildObjectKey('u', 'image/png'));
  });
});

describe('createS3Signer', () => {
  const sign = createS3Signer({ client: fakeClient(), bucket: 'media-bucket' });

  it('returns a url, the key and a 120 second expiry', async () => {
    const result = await sign({ key: 'uploads/u/a.png', contentType: 'image/png', size: 2048 });
    expect(result.key).toBe('uploads/u/a.png');
    expect(result.expiresIn).toBe(120);
    const url = new URL(result.url);
    expect(url.host).toBe('storage.example.test');
    expect(url.pathname).toBe('/media-bucket/uploads/u/a.png');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
  });

  it('binds content type and content length into the signature', async () => {
    const { url } = await sign({ key: 'uploads/u/a.png', contentType: 'image/png', size: 2048 });
    const signedHeaders = new URL(url).searchParams.get('X-Amz-SignedHeaders') ?? '';
    expect(signedHeaders.split(';')).toEqual(expect.arrayContaining(['content-type', 'content-length']));
  });

  it('produces a different signature when the size changes', async () => {
    const a = await sign({ key: 'uploads/u/a.png', contentType: 'image/png', size: 2048 });
    const b = await sign({ key: 'uploads/u/a.png', contentType: 'image/png', size: 4096 });
    expect(new URL(a.url).searchParams.get('X-Amz-Signature')).not.toBe(
      new URL(b.url).searchParams.get('X-Amz-Signature'),
    );
  });
});
