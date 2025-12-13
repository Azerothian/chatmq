import path from 'path';
import { defineConfig, devices } from '@playwright/test';

const authStatePath = path.join(__dirname, 'auth-state.json');

export default defineConfig({
  testDir: '.',
  fullyParallel: false, // Run tests serially to avoid RPC timeouts due to load
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 2, // Add 2 retries for local runs to handle flaky RPC timeouts
  workers: 1, // Single worker to avoid overwhelming the backend services
  timeout: 60000, // 60 second default timeout per test
  expect: {
    timeout: 10000, // 10 second default expect timeout
  },
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'on',
    video: 'on-first-retry',
    actionTimeout: 15000, // 15 second timeout for actions like click/fill
    navigationTimeout: 30000, // 30 second timeout for page navigations
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: authStatePath,
      },
    },
  ],
  globalSetup: require.resolve('./global-setup.ts'),
  globalTeardown: require.resolve('./global-teardown.ts'),
  outputDir: 'images',
});
