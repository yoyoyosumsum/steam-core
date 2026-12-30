import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4173);
/** 起動済みのサーバー（配布版など）に対して回すとき: E2E_URL=http://localhost:4180 npm run e2e */
const URL = process.env.E2E_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: {
    baseURL: URL ?? `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 720 },
    trace: 'off',
  },
  webServer: URL ? undefined : {
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
