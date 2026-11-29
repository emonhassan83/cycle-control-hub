import { defineConfig, devices } from '@playwright/test';

/**
 * Browser end-to-end tests. `npm test` starts a fresh stack each run:
 *  - API: `server` e2e stack — in-memory MongoDB seeded with the demo data (Atlas is never used)
 *  - Web: the client's production build (`next start`)
 * Build both first (`npm run test:build` does it).
 */
export const API_PORT = 5300;
export const WEB_PORT = 3300;
export const GATEWAY_SECRET = 'e2e-gateway-secret-0123456789';

const mobileViewport = { width: 390, height: 844 };

export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'] } },
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },
    // Firefox has no mobile emulation in Playwright; a phone-sized viewport covers the layout.
    { name: 'firefox-mobile', use: { ...devices['Desktop Firefox'], viewport: mobileViewport } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },
    { name: 'webkit-mobile', use: { ...devices['iPhone 14'] } },
  ],
  webServer: [
    {
      command: 'npm --prefix ../server run e2e:stack',
      url: `http://localhost:${API_PORT}/api/v1/health`,
      env: { E2E_API_PORT: String(API_PORT), E2E_APP_URL: `http://localhost:${WEB_PORT}`, GATEWAY_SECRET },
      timeout: 240_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      // Drop fetch results cached by `next build` (they came from whichever API the build used).
      command: `node -e "require('fs').rmSync('.next/cache/fetch-cache',{recursive:true,force:true})" && npx next start -p ${WEB_PORT}`,
      cwd: '../client',
      url: `http://localhost:${WEB_PORT}/login`,
      env: { API_BASE_URL: `http://localhost:${API_PORT}/api/v1`, GATEWAY_SECRET, NODE_ENV: 'production', INSECURE_COOKIES: '1' },
      timeout: 120_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
