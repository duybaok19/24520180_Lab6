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

async function open(page: Page, scenario?: string) {
  await stubImages(page);
  await page.goto(scenario ? `/#/tracker?scenario=${scenario}` : '/#/tracker');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Man Dan FC');
}

test.describe('streak edge cases', () => {
  test('three losses in a row after a draw: current streak is 3', async ({ page }) => {
    await open(page);
    const status = page.getByRole('status').first();
    await expect(status).toContainText('Chuỗi thua hiện tại: 3 trận');
    await expect(status).toContainText('Chuỗi thua dài nhất mùa: 3 trận');
  });

  test('a draw in the middle splits the run: current 2, longest 3', async ({ page }) => {
    await open(page, 'draw-breaks');
    const status = page.getByRole('status').first();
    await expect(status).toContainText('Chuỗi thua hiện tại: 2 trận');
    await expect(status).toContainText('Chuỗi thua dài nhất mùa: 3 trận');
  });

  test('a win after the losses resets the current streak to 0', async ({ page }) => {
    await open(page, 'win-ends');
    const status = page.getByRole('status').first();
    await expect(status).toContainText('Chuỗi thua hiện tại: 0 trận');
    await expect(status).toContainText('Chuỗi thua dài nhất mùa: 3 trận');
  });

  test('before any match is played the page says so instead of showing 0', async ({ page }) => {
    await open(page, 'no-matches');
    await expect(page.getByRole('status').first()).toContainText('Chưa có trận nào');
  });

  test('an unknown scenario falls back to the default data', async ({ page }) => {
    await open(page, 'does-not-exist');
    await expect(page.getByRole('status').first()).toContainText('Chuỗi thua hiện tại: 3 trận');
  });
});

test.describe('standings', () => {
  test('shows the gap to the second club from the bottom', async ({ page }) => {
    await open(page);
    await expect(page.getByText(/Xếp thứ 4; đội xếp thứ hai từ dưới lên: Cầu Vàng \(hơn 1 điểm\)/)).toBeVisible();
  });

  test('the table is named and exactly one row is marked as the current club', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('table', { name: 'Bảng xếp hạng' })).toBeVisible();
    await expect(page.locator('tr[aria-current="true"]')).toHaveCount(1);
    await expect(page.locator('tr[aria-current="true"]')).toContainText('Man Dan FC');
  });
});

test.describe('accessibility', () => {
  test('page has one h1, no console problems, and a stable aria snapshot', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    await open(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('main')).toMatchAriaSnapshot(`
      - main:
        - 'heading "Man Dan FC: theo dõi chuỗi thua" [level=1]'
        - status
        - table "Bảng xếp hạng"
        - heading "Phản ứng của cổ động viên" [level=2]
        - region "Dòng sự việc"
    `);
    expect(problems).toEqual([]);
  });

  test('a fan reaction can be opened with the keyboard and is announced', async ({ page }) => {
    await open(page);
    const first = page.getByRole('button', { name: /Xem diễn biến: Cổ động viên hát cổ vũ/ });
    await first.focus();
    await expect(first).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Đang xem: Cổ động viên hát cổ vũ sau trận thua')).toBeVisible();
  });
});

test('every button is at least 44x44 (WCAG 2.5.5 / EAA)', async ({ page }) => {
  await open(page);
  const buttons = page.getByRole('button');
  const count = await buttons.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const box = await buttons.nth(i).boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});
