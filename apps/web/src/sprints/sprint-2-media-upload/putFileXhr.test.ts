import { afterEach, describe, expect, it, vi } from 'vitest';
import { putFileXhr } from './putFileXhr';

class FakeXhr {
  static last: FakeXhr | undefined;
  method = '';
  url = '';
  headers: Record<string, string> = {};
  sent: unknown;
  aborted = false;
  status = 0;
  upload: { onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;

  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: unknown) {
    this.sent = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeXhr.last = undefined;
});

const file = new File(['x'], 'a.png', { type: 'image/png' });

function start(signal?: AbortSignal) {
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
  const progress: number[] = [];
  const args = { url: 'https://storage.example.test/k?sig=x', file, contentType: 'image/png', onProgress: (p: number) => progress.push(p) };
  const promise = putFileXhr(signal ? { ...args, signal } : args);
  return { promise, progress, xhr: FakeXhr.last as FakeXhr };
}

describe('putFileXhr', () => {
  it('sends a PUT of the file with the signed content type and nothing else sensitive', async () => {
    const { promise, xhr } = start();
    expect(xhr.method).toBe('PUT');
    expect(xhr.url).toBe('https://storage.example.test/k?sig=x');
    expect(xhr.headers).toEqual({ 'Content-Type': 'image/png' });
    expect(xhr.sent).toBe(file);
    xhr.status = 200;
    xhr.onload?.();
    await expect(promise).resolves.toBeUndefined();
  });

  it('turns upload progress events into whole percentages', async () => {
    const { promise, progress, xhr } = start();
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 3 });
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 2, total: 0 });
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 3, total: 3 });
    xhr.status = 200;
    xhr.onload?.();
    await promise;
    expect(progress).toEqual([33, 100]);
  });

  it('rejects with the put step and the status when storage answers 403', async () => {
    const { promise, xhr } = start();
    xhr.status = 403;
    xhr.onload?.();
    await expect(promise).rejects.toMatchObject({ step: 'put', status: 403 });
  });

  it('rejects on a network error', async () => {
    const { promise, xhr } = start();
    xhr.onerror?.();
    await expect(promise).rejects.toMatchObject({ step: 'put' });
  });

  it('aborts the request when the signal fires', async () => {
    const controller = new AbortController();
    const { promise, xhr } = start(controller.signal);
    controller.abort();
    expect(xhr.aborted).toBe(true);
    await expect(promise).rejects.toMatchObject({ step: 'put' });
  });
});
