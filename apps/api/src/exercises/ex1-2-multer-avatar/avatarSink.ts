import { randomUUID } from 'node:crypto';
import { PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';

export type AvatarContentType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface AvatarSink {
  /** Lưu ảnh và trả về khóa đối tượng (không gồm tên miền). */
  save(input: { uid: string; bytes: Uint8Array; contentType: AvatarContentType }): Promise<string>;
}

const EXTENSIONS: Record<AvatarContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

// Firebase uid chỉ gồm chữ, số; cho phép thêm _ và -. Không cho dấu chấm hay gạch chéo để khóa không thoát khỏi thư mục avatars/<uid>/.
const SAFE_UID = /^[A-Za-z0-9_-]{1,128}$/;

export function createS3AvatarSink({
  client,
  bucket,
  newId = randomUUID,
}: {
  client: S3Client;
  bucket: string;
  newId?: () => string;
}): AvatarSink {
  return {
    async save({ uid, bytes, contentType }) {
      if (!SAFE_UID.test(uid)) throw new Error('Unsafe uid for an avatar key');
      const key = `avatars/${uid}/${newId()}.${EXTENSIONS[contentType]}`;
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: bytes,
          ContentType: contentType,
          ContentLength: bytes.byteLength,
        }),
      );
      return key;
    },
  };
}
