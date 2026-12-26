import { expect, test, type Page } from '@playwright/test';

// Ảnh mẫu nằm trên cdn.example.com không tồn tại: trả một SVG nhỏ để trang không có lỗi tải ảnh.
async function stubImages(page: Page) {
  await page.route('https://cdn.example.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#888"/></svg>',
    }),
  );
}

test.beforeEach(async ({ page }) => {
  await stubImages(page);
});

test('page has no console errors or warnings while loading', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(problems).toEqual([]);
});

test('aria snapshot lists the landmarks and the headings in order', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('main')).toMatchAriaSnapshot(`
    - main:
      - heading "Dòng bằng chứng cộng đồng" [level=1]
      - region "Dòng sự việc"
      - heading "Gửi bằng chứng" [level=2]
      - heading "Bài mới nhất" [level=2]
      - region "Dòng bằng chứng"
  `);
});

test('stories are real buttons with accessible names and a text badge for verified ones', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Dòng sự việc' })).toMatchAriaSnapshot(`
    - list:
      - listitem:
        - 'button "Xem diễn biến: Hiệp 1: tình huống tranh cãi Đã xác minh"'
      - listitem:
        - 'button "Xem diễn biến: Hiệp 2: phát biểu sau trận"'
  `);
  await expect(page.getByText('Đã xác minh')).toHaveCount(1);
});

test('every button on the page has a non-empty accessible name', async ({ page }) => {
  await page.goto('/');
  const snapshot = await page.locator('body').ariaSnapshot();
  const unnamed = snapshot.split('\n').filter((line) => /^\s*- button(\s*\[[^\]]*\])*:?\s*$/.test(line));
  expect(unnamed).toEqual([]);
  expect(await page.getByRole('button').count()).toBeGreaterThanOrEqual(8);
});

test('each post card exposes Like and Verify as toggle buttons and Share as a plain button', async ({ page }) => {
  await page.goto('/');
  const card = page.getByRole('article').first();
  // Playwright coi nút không có aria-pressed là pressed=false, nên đếm thẳng theo thuộc tính.
  await expect(card.locator('button[aria-pressed]')).toHaveCount(2);
  await expect(card.getByRole('button')).toHaveCount(3);
  const like = card.getByRole('button', { name: /^Thích/ });
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByRole('button', { name: /^Chia sẻ/ })).not.toHaveAttribute('aria-pressed');
});

test('form fields are reachable by their labels and errors are announced', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Gửi bằng chứng' }).click();
  await expect(page.getByRole('alert')).toHaveText('Cần nhập chú thích');
  await page.getByLabel('Chú thích').fill('Một chú thích');
  await page.getByRole('button', { name: 'Gửi bằng chứng' }).click();
  await expect(page.getByRole('alert')).toHaveText('Cần chọn một ảnh');
});

test('the first Tab stops on a story button', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /^Xem diễn biến: Hiệp 1/ })).toBeFocused();
});
