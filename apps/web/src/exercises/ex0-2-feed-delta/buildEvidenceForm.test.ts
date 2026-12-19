import { describe, expect, it, vi } from 'vitest';
import { buildEvidenceForm, submitEvidence } from './buildEvidenceForm';

function makeFile(): File {
  return new File(['anh-gia'], 'bang-chung.png', { type: 'image/png' });
}

function makeInput() {
  return { caption: 'Bằng chứng số 1', file: makeFile() };
}

function makeFetch(response: Response) {
  return vi.fn<typeof fetch>(async () => response);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('buildEvidenceForm', () => {
  it('returns a native FormData instance', () => {
    expect(buildEvidenceForm(makeInput())).toBeInstanceOf(FormData);
  });

  it('stores the caption as text', () => {
    expect(buildEvidenceForm(makeInput()).get('caption')).toBe('Bằng chứng số 1');
  });

  it('stores the file with its original name and size', () => {
    const file = buildEvidenceForm(makeInput()).get('file');
    expect(file).toBeInstanceOf(File);
    expect((file as File).name).toBe('bang-chung.png');
    expect((file as File).size).toBe(makeFile().size);
  });

  it('contains only the caption and the file', () => {
    const keys = [...buildEvidenceForm(makeInput()).keys()].sort();
    expect(keys).toEqual(['caption', 'file']);
  });
});

describe('submitEvidence', () => {
  const options = (fetchFn: typeof fetch, signal?: AbortSignal) => ({
    fetchFn,
    url: 'https://api.example.com/api/v2/posts',
    token: 'token-gia',
    ...(signal ? { signal } : {}),
  });

  it('posts a FormData body to the given url', async () => {
    const fetchFn = makeFetch(jsonResponse({ ok: true }));
    await submitEvidence(makeInput(), options(fetchFn));
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe('https://api.example.com/api/v2/posts');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBeInstanceOf(FormData);
  });

  it('sends the bearer token', async () => {
    const fetchFn = makeFetch(jsonResponse({ ok: true }));
    await submitEvidence(makeInput(), options(fetchFn));
    const headers = new Headers(fetchFn.mock.calls[0]?.[1]?.headers);
    expect(headers.get('authorization')).toBe('Bearer token-gia');
  });

  it('never sets Content-Type so the browser computes the multipart boundary', async () => {
    const fetchFn = makeFetch(jsonResponse({ ok: true }));
    await submitEvidence(makeInput(), options(fetchFn));
    const headers = new Headers(fetchFn.mock.calls[0]?.[1]?.headers);
    expect(headers.has('content-type')).toBe(false);
  });

  it('passes the abort signal to fetch', async () => {
    const controller = new AbortController();
    const fetchFn = makeFetch(jsonResponse({ ok: true }));
    await submitEvidence(makeInput(), options(fetchFn, controller.signal));
    expect(fetchFn.mock.calls[0]?.[1]?.signal).toBe(controller.signal);
  });

  it('returns the parsed json when the response is ok', async () => {
    const fetchFn = makeFetch(jsonResponse({ _id: 'post-1' }));
    await expect(submitEvidence(makeInput(), options(fetchFn))).resolves.toEqual({ _id: 'post-1' });
  });

  it('throws with the status when the response is not ok', async () => {
    const fetchFn = makeFetch(jsonResponse({ error: 'Missing token' }, 401));
    await expect(submitEvidence(makeInput(), options(fetchFn))).rejects.toThrow('Upload failed with status 401');
  });

  it('lets a network failure reject the promise', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(submitEvidence(makeInput(), options(fetchFn))).rejects.toThrow('Failed to fetch');
  });
});
