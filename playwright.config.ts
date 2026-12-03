import { defineConfig } from '@playwright/test';

// The e2e tests run their own backend and frontend on separate ports, with their own database,
// so they never touch your data or clash with `npm run dev`.
export const E2E_DATABASE = 'data/e2e.db';
const API_PORT = 8001;
const WEB_PORT = 5174;

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // CI also writes an HTML report, which the workflow uploads when the run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      // Reseed first, so every run starts from the same sample data.
      command: `uv run python -m backend.seed && uv run uvicorn backend.main:create_app --factory --host 127.0.0.1 --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/openapi.json`,
      env: { ACCOUNTABLE_DB: E2E_DATABASE },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Its own mode, so Vite's one-dev-server-per-project lock doesn't clash with `npm run dev`.
      command: 'npm run dev --workspace frontend -- --mode e2e',
      url: `http://localhost:${WEB_PORT}`,
      env: { ACCOUNTABLE_WEB_PORT: String(WEB_PORT), ACCOUNTABLE_API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
