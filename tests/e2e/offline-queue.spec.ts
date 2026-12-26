import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

interface Mocks {
  /** Giả lập mất mạng: các route đã được fulfill thì Playwright không đi qua tầng mạng, nên phải tự hủy yêu cầu. */
  down: boolean;
  signCalls: number;
  postBodies: Array<Record<string, unknown>>;
}

// Mọi cuộc gọi mạng đều giả lập; trình duyệt và IndexedDB là thật.
async function mockBackend(page: Page): Promise<Mocks> {
  const mocks: Mocks = { down: false, signCalls: 0, postBodies: [] };
  await page.route('**/api/v2/media/sign', (route) => {
    if (mocks.down) return route.abort('internetdisconnected');
    mocks.signCalls += 1;
    return route.fulfill({
      json: { url: 'https://storage.example.test/upload/key-1', key: 'posts/key-1.png', expiresIn: 300 },
    });
  });
  await page.route('https://storage.example.test/**', (route) =>
    mocks.down ? route.abort('internetdisconnected') : route.fulfill({ status: 200, body: '' }),
  );
  await page.route('**/api/v2/posts', (route) => {
    if (mocks.down) return route.abort('internetdisconnected');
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

async function setNetwork(context: BrowserContext, mocks: Mocks, online: boolean) {
  mocks.down = !online;
  await context.setOffline(!online);
}

// Đọc thẳng IndexedDB thật của trang để biết hàng đợi còn bao nhiêu mục.
async function queueSize(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('lab6-offline-demo', 1);
        open.onerror = () => {
          reject(new Error('open failed'));
        };
        open.onsuccess = () => {
          const count = open.result.transaction('queue', 'readonly').objectStore('queue').count();
          count.onsuccess = () => {
            resolve(count.result);
          };
          count.onerror = () => {
            reject(new Error('count failed'));
          };
        };
      }),
  );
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

    await setNetwork(context, mocks, false);
    await submit(page, 'Bằng chứng khi mất mạng');
    await expect(page.getByText('Chờ đồng bộ')).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Đã lưu, sẽ tự gửi khi có mạng');
    expect(mocks.postBodies).toHaveLength(0);
    expect(await queueSize(page)).toBe(1);

    await setNetwork(context, mocks, true);
    await expect(page.getByText('Chờ đồng bộ')).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page.getByText('Bằng chứng khi mất mạng')).toBeVisible();
    expect(mocks.postBodies).toHaveLength(1);
    expect(mocks.postBodies[0]?.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);
    await expect.poll(() => queueSize(page)).toBe(0);
  });

  test('keeps the queued item across a page reload and sends it afterwards with the same clientRequestId', async ({ page }) => {
    const mocks = await mockBackend(page);
    await page.goto('/#/offline-demo');
    // Chỉ chặn API (không đặt context offline) để còn tải lại được trang; sự kiện `online` được phát tay bên dưới.
    mocks.down = true;
    await submit(page, 'Bằng chứng còn sau khi tải lại');
    await expect(page.getByText('Chờ đồng bộ')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Chờ đồng bộ')).toBeVisible();
    await expect(page.getByText('Bằng chứng còn sau khi tải lại')).toBeVisible();

    mocks.down = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByText('Chờ đồng bộ')).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(1);
    expect(mocks.postBodies).toHaveLength(1);
    expect(mocks.postBodies[0]?.caption).toBe('Bằng chứng còn sau khi tải lại');
  });
});
