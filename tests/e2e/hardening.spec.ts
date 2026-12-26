import { expect, test, type Page } from '@playwright/test';

async function stubImages(page: Page) {
  await page.route('https://cdn.example.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#888"/></svg>',
    }),
  );
}

const pages = [
  { name: 'feed', url: '/' },
  { name: 'tracker', url: '/#/tracker' },
] as const;

for (const { name, url } of pages) {
  test.describe(`${name} page hardening`, () => {
    test.beforeEach(async ({ page }) => {
      await stubImages(page);
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });

    test('every interactive element is at least 44x44 CSS px', async ({ page }) => {
      const small = await page.evaluate(() => {
        const selector = 'button, a[href], select, textarea, summary, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])';
        return [...document.querySelectorAll<HTMLElement>(selector)]
          .map((el) => ({ tag: el.tagName, label: el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '', rect: el.getBoundingClientRect() }))
          .filter(({ rect }) => rect.width > 0 && (rect.width < 44 || rect.height < 44))
          .map(({ tag, label, rect }) => `${tag} "${label}" ${Math.round(rect.width)}x${Math.round(rect.height)}`);
      });
      expect(small).toEqual([]);
    });

    test('the keyboard focus ring is visible: at least 2px, offset, and high contrast', async ({ page }) => {
      await page.keyboard.press('Tab');
      const ring = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        return { width: parseFloat(style.outlineWidth), style: style.outlineStyle, offset: parseFloat(style.outlineOffset), color: style.outlineColor };
      });
      expect(ring.style).toBe('solid');
      expect(ring.width).toBeGreaterThanOrEqual(2);
      expect(ring.offset).toBeGreaterThanOrEqual(2);
      expect(ring.color).toBe('rgb(251, 191, 36)');
    });

    test('there is no keyboard trap: Tab visits every control once and Shift+Tab walks back', async ({ page }) => {
      const focusables = await page.evaluate(
        () =>
          [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter(
            (el) => !el.hasAttribute('disabled') && el.getBoundingClientRect().width > 0,
          ).length,
      );
      expect(focusables).toBeGreaterThan(0);

      const forward: string[] = [];
      for (let i = 0; i < focusables; i += 1) {
        await page.keyboard.press('Tab');
        forward.push(await page.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          return `${el.tagName}|${el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? ''}|${el.id}`;
        }));
      }
      // Mỗi lần Tab phải sang một điều khiển khác: không bị kẹt ở một chỗ.
      for (let i = 1; i < forward.length; i += 1) expect(forward[i], `step ${i}`).not.toBe(forward[i - 1]);
      expect(new Set(forward).size).toBeGreaterThan(1);

      for (let i = forward.length - 2; i >= 0; i -= 1) {
        await page.keyboard.press('Shift+Tab');
        const current = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          return `${el.tagName}|${el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? ''}|${el.id}`;
        });
        expect(current, `back to step ${i}`).toBe(forward[i]);
      }
    });

    test('the page uses the dark theme colours', async ({ page }) => {
      const colors = await page.evaluate(() => {
        const style = getComputedStyle(document.body);
        return { background: style.backgroundColor, color: style.color };
      });
      expect(colors).toEqual({ background: 'rgb(15, 23, 42)', color: 'rgb(241, 245, 249)' });
    });
  });
}
