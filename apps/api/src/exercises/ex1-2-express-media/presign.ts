import { randomUUID } from 'node:crypto';
import { PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { SignRequest } from './signRequestSchema.js';

export const PRESIGN_EXPIRES_SECONDS = 120;

const EXTENSIONS: Record<SignRequest['contentType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function buildObjectKey(uid: string, contentType: SignRequest['contentType']): string {
  return `uploads/${uid}/${randomUUID()}.${EXTENSIONS[contentType]}`;
}

export type SignInput = Omit<SignRequest, 'head'> & { key: string };
export type SignResult = { url: string; key: string; expiresIn: number };
export type Signer = (input: SignInput) => Promise<SignResult>;

export function createS3Signer({ client, bucket }: { client: S3Client; bucket: string }): Signer {
  return async ({ key, contentType, size }) => {
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: size,
    });
    const url = await getSignedUrl(client, command, {
      expiresIn: PRESIGN_EXPIRES_SECONDS,
      signableHeaders: new Set(['content-type', 'content-length']),
    });
    return { url, key, expiresIn: PRESIGN_EXPIRES_SECONDS };
  };
}
