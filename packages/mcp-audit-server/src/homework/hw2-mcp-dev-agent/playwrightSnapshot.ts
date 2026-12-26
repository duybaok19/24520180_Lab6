import type { GetAriaSnapshot } from './createDevAgentServer.js';

type PageLike = {
  goto: (url: string, options?: { waitUntil?: 'load' | 'domcontentloaded' | 'networkidle' }) => Promise<unknown>;
  locator: (selector: string) => { ariaSnapshot: () => Promise<string> };
};
type BrowserLike = { newPage: () => Promise<PageLike>; close: () => Promise<void> };
export type BrowserLauncher = () => Promise<BrowserLike>;

/** Mặc định mở Chromium không giao diện. Đặt PW_CHANNEL=chrome để dùng Chrome cài sẵn trên máy. */
const launchChromium: BrowserLauncher = async () => {
  const { chromium } = await import('@playwright/test');
  const channel = process.env.PW_CHANNEL;
  return chromium.launch(channel ? { channel } : {});
};

/** Mỗi lần gọi mở một trình duyệt mới và luôn đóng nó, kể cả khi lỗi. */
export function createPlaywrightSnapshot({ launch = launchChromium }: { launch?: BrowserLauncher } = {}): GetAriaSnapshot {
  return async (url) => {
    const browser = await launch();
    try {
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'load' });
      return await page.locator('body').ariaSnapshot();
    } finally {
      await browser.close();
    }
  };
}
