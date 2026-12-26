import { expect, test, type Page } from '@playwright/test';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

interface Mocks {
  signCalls: number;
  postBodies: Array<Record<string, unknown>>;
}

// Mọi cuộc gọi mạng đều giả lập; trình duyệt và IndexedDB là thật.
async function mockBackend(page: Page): Promise<Mocks> {
  const mocks: Mocks = { signCalls: 0, postBodies: [] };
  await page.route('**/api/v2/media/sign', (route) => {
    mocks.signCalls += 1;
    return route.fulfill({
      json: { url: 'https://storage.example.test/upload/key-1', key: 'posts/key-1.png', expiresIn: 300 },
    });
  });
  await page.route('https://storage.example.test/**', (route) => route.fulfill({ status: 200, body: '' }));
  await page.route('**/api/v2/posts', (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    mocks.postBodies.push(body);
    return route.fulfill({
      status: 201,
      json: {
        _id: 'srv-1',
        authorUid: 'uid-demo',
        username: 'demo',
        caption: body.caption,
        mediaUrl: 'https://cdn.example.com/srv-1.png',
        createdAt: '2026-12-26T10:00:00.000Z',
        clientRequestId: body.clientRequestId,
      },
    });
  });
  await page.route('https://cdn.example.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  return mocks;
}

async function submit(page: Page, caption: string) {
  await page.getByLabel('Chú thích').fill(caption);
  await page.getByLabel('Ảnh bằng chứng').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
  await page.getByRole('button', { name: 'Gửi bằng chứng' }).click();
}

test.describe('offline queue with real IndexedDB', () => {
  test('queues while offline, shows the badge, and sends once when the network is back', async ({ page, context }) => {
    const mocks = await mockBackend(page);
    await page.goto('/#/offline-demo');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await context.setOffline(true);
    await submit(page, 'Bằng chứng khi mất mạng');
    await expect(page.getByText('Chờ đồng bộ')).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Đã lưu, sẽ tự gửi khi có mạng');
    expect(mocks.postBodies).toHaveLength(0);

    await context.setOffline(false);
    await expect(page.getByText('Chờ đồng bộ')).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page.getByText('Bằng chứng khi mất mạng')).toBeVisible();
    expect(mocks.postBodies).toHaveLength(1);
    expect(mocks.postBodies[0]?.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('keeps the queued item across a page reload and sends it afterwards with the same clientRequestId', async ({ page, context }) => {
    const mocks = await mockBackend(page);
    await page.goto('/#/offline-demo');
    await context.setOffline(true);
    await submit(page, 'Bằng chứng còn sau khi tải lại');
    await expect(page.getByText('Chờ đồng bộ')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Chờ đồng bộ')).toBeVisible();
    await expect(page.getByText('Bằng chứng còn sau khi tải lại')).toBeVisible();

    await context.setOffline(false);
    await expect(page.getByText('Chờ đồng bộ')).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(1);
    expect(mocks.postBodies).toHaveLength(1);
    expect(mocks.postBodies[0]?.caption).toBe('Bằng chứng còn sau khi tải lại');
  });
});
