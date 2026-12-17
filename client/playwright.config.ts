import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5196';

export default defineConfig({
  testDir: './e2e',
  outputDir: './node_modules/.cache/trozi-playwright',
  workers: 2,
  use: {
    baseURL,
    channel: process.env.PW_CHANNEL || 'chrome',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5196 --strictPort',
    url: baseURL,
    env: { VITE_API_URL: '/api' },
  },
});
