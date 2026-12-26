import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;
// E2E_PREVIEW=1: kiểm thử trên bản dựng (vite preview) thay vì máy chủ dev, để số đo LCP/INP sát thực tế hơn (dùng trong CI).
const serverCommand = process.env.E2E_PREVIEW
  ? `npm run build -w @lab6/web && npm exec -w @lab6/web -- vite preview --host 127.0.0.1 --port ${PORT} --strictPort`
  : `npm run dev -w @lab6/web -- --host 127.0.0.1 --port ${PORT} --strictPort`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // PW_CHANNEL=chrome dùng Chrome đã cài sẵn trên máy thay cho bản Chromium của Playwright.
      use: { ...devices['Desktop Chrome'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) },
    },
  ],
  webServer: {
    command: serverCommand,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
