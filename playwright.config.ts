import { defineConfig } from '@playwright/test';

// Override PLAYWRIGHT_PORT and USERLY_API_PORT to run alongside another checkout's test run.
const webPort = Number(process.env.PLAYWRIGHT_PORT || 4175);
const apiPort = Number(process.env.USERLY_API_PORT || 4176);
const origin = 'http://127.0.0.1:' + webPort;
const apiOrigin = 'http://127.0.0.1:' + apiPort;

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  use: {
    baseURL: origin,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: [
    {
      command: 'bun run build --mode test && bun run preview --host 127.0.0.1 --port ' + webPort + ' --strictPort',
      url: origin,
      env: { USERLY_API_ORIGIN: apiOrigin },
    },
    {
      // Test-only stage API with in-memory stores and deterministic templates (tests/browser/support).
      command: 'node tests/browser/support/e2e-api.ts',
      url: apiOrigin + '/api/v1/health',
      env: { USERLY_API_PORT: String(apiPort) },
    },
  ],
});
