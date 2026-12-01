import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Tests run in a fixed US time zone, so a date that slips by a day fails a test.
const TEST_TIME_ZONE = 'America/Los_Angeles';
process.env.TZ ??= TEST_TIME_ZONE;

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);

export default defineConfig({
  plugins: [react()],
  server: {
    port: webPort,
    strictPort: true,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    env: { TZ: TEST_TIME_ZONE },
  },
});
