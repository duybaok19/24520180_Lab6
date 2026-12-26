import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const signRequestSchema = z.object({
  contentType: z.enum(ALLOWED_CONTENT_TYPES),
  size: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  // Base64 của tối đa 32 byte đầu tệp (44 ký tự) để dò chữ ký tệp, không cho client chỉ khai Content-Type.
  head: z
    .base64()
    .min(4)
    .max(44)
    .refine((value) => Buffer.from(value, 'base64').length <= 32),
});

export type SignRequest = z.infer<typeof signRequestSchema>;
