import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const signRequestSchema = z.object({
  contentType: z.enum(ALLOWED_CONTENT_TYPES),
  size: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
});

export type SignRequest = z.infer<typeof signRequestSchema>;
