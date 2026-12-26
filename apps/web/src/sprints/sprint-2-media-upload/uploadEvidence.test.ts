import { describe, expect, it, vi } from 'vitest';
import { UploadError, uploadEvidence, type PutFile } from './uploadEvidence';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const file = new File([PNG], 'bang-chung.png', { type: 'image/png' });

const createdPost = {
  _id: 'p1',
  authorUid: 'user-1',
  username: 'binh',
  caption: 'Bằng chứng',
  mediaUrl: 'https://cdn.example.com/uploads/user-1/abc.png',
  createdAt: '2026-12-18T08:00:00.000Z',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function setup(overrides: { sign?: () => Response; save?: () => Response; put?: PutFile } = {}) {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith('/api/v2/media/sign')) {
      return (
        overrides.sign?.() ??
        json({ url: 'https://storage.example.test/uploads/user-1/abc.png?sig=x', key: 'uploads/user-1/abc.png', expiresIn: 120 })
      );
    }
    if (url.endsWith('/api/v2/posts')) return overrides.save?.() ?? json(createdPost, 201);
    throw new Error(`unexpected url ${url}`);
  }) as unknown as typeof fetch;
  const putFile = vi.fn<PutFile>(
    overrides.put ??
      (async ({ onProgress }) => {
        onProgress(50);
        onProgress(100);
      }),
  );
  const deps = { baseUrl: 'https://api.example.test', getToken: async () => 'token-1', fetchFn, putFile };
  return { deps, calls, fetchFn, putFile };
}

const input = { file, caption: 'Bằng chứng', username: 'binh' };

describe('uploadEvidence', () => {
  it('signs with the bearer token and sends the declared type, size and first bytes', async () => {
    const { deps, calls } = setup();
    await uploadEvidence(input, deps);
    const sign = calls[0];
    expect(sign?.init?.method).toBe('POST');
    expect((sign?.init?.headers as Record<string, string>).Authorization).toBe('Bearer token-1');
    const body = JSON.parse(String(sign?.init?.body)) as { contentType: string; size: number; head: string };
    expect(body.contentType).toBe('image/png');
    expect(body.size).toBe(file.size);
    expect(Array.from(Buffer.from(body.head, 'base64'))).toEqual(Array.from(PNG.slice(0, 12)));
  });

  it('puts the file straight to the signed url with the same content type and reports progress', async () => {
    const { deps, putFile } = setup();
    const progress: number[] = [];
    await uploadEvidence({ ...input, onProgress: (value) => progress.push(value) }, deps);
    expect(putFile).toHaveBeenCalledTimes(1);
    const args = putFile.mock.calls[0]?.[0];
    expect(args?.url).toBe('https://storage.example.test/uploads/user-1/abc.png?sig=x');
    expect(args?.contentType).toBe('image/png');
    expect(args?.file).toBe(file);
    expect(progress).toEqual([50, 100]);
  });

  it('uses the real type of the file for both the signature request and the upload', async () => {
    const { deps, calls, putFile } = setup();
    const jpeg = new File([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])], 'a.jpg', { type: 'image/jpeg' });
    await uploadEvidence({ ...input, file: jpeg }, deps);
    expect(JSON.parse(String(calls[0]?.init?.body)).contentType).toBe('image/jpeg');
    expect(putFile.mock.calls[0]?.[0].contentType).toBe('image/jpeg');
  });

  it('saves only the media key, never the bytes, and returns the validated post', async () => {
    const { deps, calls } = setup();
    const post = await uploadEvidence(input, deps);
    const save = calls[1];
    expect(save?.url).toBe('https://api.example.test/api/v2/posts');
    expect((save?.init?.headers as Record<string, string>).Authorization).toBe('Bearer token-1');
    expect(JSON.parse(String(save?.init?.body))).toEqual({
      caption: 'Bằng chứng',
      username: 'binh',
      mediaKey: 'uploads/user-1/abc.png',
    });
    expect(post._id).toBe('p1');
  });

  it('rejects a file over 5MB or of another type before any network call', async () => {
    const { deps, fetchFn, putFile } = setup();
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'lon.png', { type: 'image/png' });
    const gif = new File([PNG], 'a.gif', { type: 'image/gif' });
    for (const bad of [big, gif]) {
      await expect(uploadEvidence({ ...input, file: bad }, deps)).rejects.toMatchObject({ step: 'validate' });
    }
    expect(fetchFn).not.toHaveBeenCalled();
    expect(putFile).not.toHaveBeenCalled();
  });

  it('stops at the signing step on 401 and never uploads', async () => {
    const { deps, putFile, calls } = setup({ sign: () => json({ error: 'unauthorized' }, 401) });
    await expect(uploadEvidence(input, deps)).rejects.toMatchObject({ step: 'sign', status: 401 });
    expect(putFile).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
  });

  it('stops at the signing step when the response does not match the schema', async () => {
    const { deps, putFile } = setup({ sign: () => json({ url: 'javascript:alert(1)', key: 'k', expiresIn: 1 }) });
    await expect(uploadEvidence(input, deps)).rejects.toMatchObject({ step: 'sign' });
    expect(putFile).not.toHaveBeenCalled();
  });

  it('stops at the upload step when the storage refuses the file and saves no post', async () => {
    const { deps, calls } = setup({
      put: async () => {
        throw new UploadError('put', 'Storage answered 403', 403);
      },
    });
    await expect(uploadEvidence(input, deps)).rejects.toMatchObject({ step: 'put', status: 403 });
    expect(calls.some((call) => call.url.endsWith('/api/v2/posts'))).toBe(false);
  });

  it('reports the save step when the post cannot be stored', async () => {
    const { deps } = setup({ save: () => json({ error: 'internal_error' }, 500) });
    await expect(uploadEvidence(input, deps)).rejects.toMatchObject({ step: 'save', status: 500 });
  });

  it('passes the abort signal to every step', async () => {
    const { deps, fetchFn, putFile } = setup();
    const controller = new AbortController();
    await uploadEvidence(input, { ...deps, signal: controller.signal });
    for (const call of vi.mocked(fetchFn).mock.calls) {
      expect(call[1]?.signal).toBe(controller.signal);
    }
    expect(putFile.mock.calls[0]?.[0].signal).toBe(controller.signal);
  });

  it('sends the clientRequestId in the save request so a retry cannot create a second post (bonus 1)', async () => {
    const { deps, calls } = setup();
    const id = '3f2b8c1e-6a4d-4e0b-9f57-1c2d3e4f5a6b';
    await uploadEvidence({ ...input, clientRequestId: id }, deps);
    const save = calls.find((call) => call.url.endsWith('/api/v2/posts'));
    expect(JSON.parse(String(save?.init?.body))).toMatchObject({ clientRequestId: id });
  });

  it('does not send the field at all when no clientRequestId is given', async () => {
    const { deps, calls } = setup();
    await uploadEvidence(input, deps);
    const save = calls.find((call) => call.url.endsWith('/api/v2/posts'));
    expect(JSON.parse(String(save?.init?.body))).not.toHaveProperty('clientRequestId');
  });
});
