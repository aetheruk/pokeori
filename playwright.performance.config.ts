import { defineConfig } from '@playwright/test'

// This suite targets an already-running, isolated standalone build.
// Do not start a second development server or save authenticated traces.
export default defineConfig({
  testDir: './e2e',
  testMatch: ['production-csp.pw.ts', 'admin-load-test.pw.ts', 'production-interactions.pw.ts', 'mobile-soak.pw.ts', 'navigation-timings.pw.ts', 'performance-reporting.pw.ts'],
  workers: 1,
  timeout: 150_000,
  use: {
    browserName: 'chromium',
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined },
  },
})
