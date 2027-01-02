import { defineConfig, devices } from '@playwright/test';

// SITE=https://... runs the same tests against a deployed copy.
const site = process.env.SITE;
const channel = process.env.CI ? undefined : 'chrome';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 6,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { baseURL: site ?? 'http://localhost:4173', channel },
  webServer: site ? undefined : { command: 'npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel }, testMatch: /layout/ },
  ],
});
