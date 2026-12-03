import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end visitor journeys against the production web build and the real API + PostgreSQL.
 * Locally: `npm run db:start && npm run db:seed` first. Real MapLibre/WebGL rendering runs via SwiftShader.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } }, testMatch: /responsive|a11y/ },
  ],
  webServer: [
    {
      command: 'npm run dev:api',
      url: 'http://localhost:8787/ready',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'npm run build -w @rizal/web && npm run preview -w @rizal/web',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
});
