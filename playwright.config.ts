import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4175';

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  use: {
    baseURL: origin,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4175 --strictPort',
    url: origin,
  },
});
