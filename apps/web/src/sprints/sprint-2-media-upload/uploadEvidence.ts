import { z } from 'zod';
import { PostSchema, type Post } from '../../types/post';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const HEAD_BYTES = 32;

export type UploadStep = 'validate' | 'sign' | 'put' | 'save';

export class UploadError extends Error {
  readonly step: UploadStep;
  readonly status: number | undefined;

  constructor(step: UploadStep, message: string, status?: number) {
    super(message);
    this.name = 'UploadError';
    this.step = step;
    this.status = status;
  }
}

export type PutFile = (args: {
  url: string;
  file: File;
  contentType: string;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}) => Promise<void>;

export interface UploadDeps {
  baseUrl: string;
  getToken: () => Promise<string>;
  fetchFn: typeof fetch;
  putFile: PutFile;
  signal?: AbortSignal;
}

export interface UploadInput {
  file: File;
  caption: string;
  username: string;
  clientRequestId?: string;
  onProgress?: (percent: number) => void;
}

const SignResponseSchema = z.object({
  url: z.url({ protocol: /^https?$/ }),
  key: z.string().min(1),
  expiresIn: z.number(),
});

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function postJson(
  deps: UploadDeps,
  token: string,
  path: string,
  body: unknown,
  step: UploadStep,
): Promise<unknown> {
  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  };
  if (deps.signal) init.signal = deps.signal;
  const response = await deps.fetchFn(`${deps.baseUrl}${path}`, init);
  if (!response.ok) {
    throw new UploadError(step, `Server answered ${response.status}`, response.status);
  }
  return response.json();
}

export async function uploadEvidence(input: UploadInput, deps: UploadDeps): Promise<Post> {
  const { file, caption, username, onProgress, clientRequestId } = input;

  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new UploadError('validate', 'Chỉ nhận ảnh JPEG, PNG hoặc WebP');
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new UploadError('validate', 'Ảnh tối đa 5MB');
  }

  const token = await deps.getToken();
  const head = toBase64(new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()));

  const signed = SignResponseSchema.safeParse(
    await postJson(deps, token, '/api/v2/media/sign', { contentType: file.type, size: file.size, head }, 'sign'),
  );
  if (!signed.success) {
    throw new UploadError('sign', 'Phản hồi ký URL không hợp lệ');
  }

  const put: Parameters<PutFile>[0] = {
    url: signed.data.url,
    file,
    contentType: file.type,
    onProgress: (percent) => onProgress?.(percent),
  };
  if (deps.signal) put.signal = deps.signal;
  await deps.putFile(put);

  const saved = PostSchema.safeParse(
    await postJson(deps, token, '/api/v2/posts', { caption, username, mediaKey: signed.data.key, ...(clientRequestId ? { clientRequestId } : {}) }, 'save'),
  );
  if (!saved.success) {
    throw new UploadError('save', 'Phản hồi lưu bài không hợp lệ');
  }
  return saved.data;
}
