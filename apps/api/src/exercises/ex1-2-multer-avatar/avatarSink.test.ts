import { PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import { createS3AvatarSink } from './avatarSink.js';

function setup() {
  const send = vi.fn(async (_command: unknown) => ({}));
  const client = { send } as unknown as S3Client;
  const sink = createS3AvatarSink({ client, bucket: 'bucket-x', newId: () => 'id-1' });
  return { send, sink };
}

describe('createS3AvatarSink', () => {
  it('puts the bytes under avatars/<uid>/<id>.<ext> with the content type and length', async () => {
    const { send, sink } = setup();
    const bytes = Buffer.from([1, 2, 3, 4, 5]);
    const key = await sink.save({ uid: 'user-1', bytes, contentType: 'image/png' });
    expect(key).toBe('avatars/user-1/id-1.png');
    expect(send).toHaveBeenCalledTimes(1);
    const command = send.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect((command as PutObjectCommand).input).toEqual({
      Bucket: 'bucket-x',
      Key: 'avatars/user-1/id-1.png',
      Body: bytes,
      ContentType: 'image/png',
      ContentLength: 5,
    });
  });

  it.each([
    ['image/jpeg', 'jpg'],
    ['image/png', 'png'],
    ['image/webp', 'webp'],
  ] as const)('uses the extension %s -> .%s', async (contentType, ext) => {
    const { sink } = setup();
    expect(await sink.save({ uid: 'u', bytes: Buffer.from([1]), contentType })).toBe(`avatars/u/id-1.${ext}`);
  });

  it.each(['', '../evil', 'a/b', 'a b', 'user.1', 'x'.repeat(129)])('refuses the uid %j and writes nothing', async (uid) => {
    const { send, sink } = setup();
    await expect(sink.save({ uid, bytes: Buffer.from([1]), contentType: 'image/png' })).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });

  it('accepts a 128 character uid made of letters, digits, _ and -', async () => {
    const { sink } = setup();
    const uid = `${'a'.repeat(100)}_-${'9'.repeat(26)}`;
    expect(uid).toHaveLength(128);
    await expect(sink.save({ uid, bytes: Buffer.from([1]), contentType: 'image/png' })).resolves.toBe(`avatars/${uid}/id-1.png`);
  });

  it('lets a storage failure propagate', async () => {
    const send = vi.fn(async () => {
      throw new Error('boom');
    });
    const sink = createS3AvatarSink({ client: { send } as unknown as S3Client, bucket: 'b', newId: () => 'id' });
    await expect(sink.save({ uid: 'u', bytes: Buffer.from([1]), contentType: 'image/png' })).rejects.toThrow('boom');
  });
});
