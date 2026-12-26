import { expect, test, type Page } from '@playwright/test';

// Đo LCP, CLS và độ trễ tương tác (nền của INP) bằng PerformanceObserver có sẵn của trình duyệt, không cần thư viện thêm.
// Ngưỡng dưới đây là bản nới cho CI (máy chung, chạy headless); mục tiêu "tốt" của Core Web Vitals là LCP <= 2500ms, INP <= 200ms, CLS <= 0.1.
const LIMITS = { lcpMs: 4000, inpMs: 500, cls: 0.25 };

async function stubImages(page: Page) {
  await page.route('https://cdn.example.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#888"/></svg>',
    }),
  );
}

async function observe(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __vitals: { lcp: number; cls: number; worstInteraction: number } };
    w.__vitals = { lcp: 0, cls: 0, worstInteraction: 0 };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.__vitals.lcp = entry.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as Array<{ value: number; hadRecentInput: boolean }>) {
        if (!entry.hadRecentInput) w.__vitals.cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.__vitals.worstInteraction = Math.max(w.__vitals.worstInteraction, entry.duration);
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
  });
}

test('feed page stays within the CI web-vitals budget and records a trace', async ({ page }, testInfo) => {
  await stubImages(page);
  await observe(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Tương tác thật: bấm vài nút "Thích" để có mẫu độ trễ tương tác.
  const likes = page.getByRole('button', { name: /^Thích:/ });
  const count = Math.min(await likes.count(), 3);
  for (let i = 0; i < count; i += 1) await likes.nth(i).click();
  await page.waitForTimeout(300);

  const vitals = await page.evaluate(() => (window as unknown as { __vitals: { lcp: number; cls: number; worstInteraction: number } }).__vitals);
  await testInfo.attach('web-vitals.json', { body: JSON.stringify({ ...vitals, limits: LIMITS }, null, 2), contentType: 'application/json' });
  await testInfo.attach('aria-snapshot.yml', { body: await page.getByRole('main').ariaSnapshot(), contentType: 'text/plain' });

  expect(vitals.lcp, 'LCP was not reported').toBeGreaterThan(0);
  expect(vitals.lcp).toBeLessThanOrEqual(LIMITS.lcpMs);
  expect(vitals.worstInteraction).toBeLessThanOrEqual(LIMITS.inpMs);
  expect(vitals.cls).toBeLessThanOrEqual(LIMITS.cls);
});
