import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build -- --mode e2e --outDir dist-e2e && npm run preview -- --mode e2e --outDir dist-e2e --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    timeout: 60_000,
    env: {
      VITE_FIREBASE_API_KEY: 'playwright-fixture-key',
      VITE_FIREBASE_APP_ID: '1:000000000001:web:stillpage-e2e',
      VITE_FIREBASE_PROJECT_ID: 'stillpage-e2e',
      VITE_FIREBASE_APPCHECK_SITE_KEY: '',
      VITE_FIREBASE_APPCHECK_DEBUG: 'false',
    },
  },
})
