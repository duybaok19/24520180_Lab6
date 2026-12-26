import { describe, expect, it, vi } from 'vitest';
import { createPlaywrightSnapshot } from './playwrightSnapshot.js';
import type { BrowserLauncher } from './playwrightSnapshot.js';

function fakeLauncher(options: { snapshot?: string; gotoError?: Error } = {}) {
  const calls: string[] = [];
  const page = {
    goto: vi.fn(async (url: string) => {
      calls.push(`goto ${url}`);
      if (options.gotoError) throw options.gotoError;
    }),
    locator: vi.fn((selector: string) => {
      calls.push(`locator ${selector}`);
      return { ariaSnapshot: async () => options.snapshot ?? '- main' };
    }),
  };
  const browser = {
    newPage: vi.fn(async () => page),
    close: vi.fn(async () => {
      calls.push('close');
    }),
  };
  const launch: BrowserLauncher = vi.fn(async () => browser);
  return { launch, browser, page, calls };
}

describe('createPlaywrightSnapshot', () => {
  it('opens the url, reads the aria snapshot of the body and closes the browser', async () => {
    const { launch, calls } = fakeLauncher({ snapshot: '- main:\n  - heading "A" [level=1]' });
    const snapshot = await createPlaywrightSnapshot({ launch })('http://127.0.0.1:5173/#/tracker');
    expect(snapshot).toBe('- main:\n  - heading "A" [level=1]');
    expect(calls).toEqual(['goto http://127.0.0.1:5173/#/tracker', 'locator body', 'close']);
  });

  it('closes the browser even when navigation fails, and rethrows', async () => {
    const { launch, browser } = fakeLauncher({ gotoError: new Error('refused') });
    await expect(createPlaywrightSnapshot({ launch })('http://localhost:9/')).rejects.toThrow('refused');
    expect(browser.close).toHaveBeenCalledOnce();
  });

  it('launches a fresh browser for every call so one audit cannot leak into the next', async () => {
    const { launch } = fakeLauncher();
    const getSnapshot = createPlaywrightSnapshot({ launch });
    await getSnapshot('http://localhost:1/');
    await getSnapshot('http://localhost:2/');
    expect(launch).toHaveBeenCalledTimes(2);
  });
});
