
const { defineConfig, devices } = require('@playwright/test');

if (process.env.CI) {
  process.env.API_BASE_URL = process.env.API_BASE_URL || 'http://127.0.0.1:5000/api/v1';
}

module.exports = defineConfig({
  testDir: './tests/e2e',
  // Live API checks and the staging signup flow need a separately configured environment.
  testIgnore: process.env.CI
    ? [
      '**/backend-api.spec.js',
      '**/cors-headers.spec.js',
      '**/cors-test.spec.js',
      '**/live-production.spec.js',
      '**/order-flow.spec.js',
      '**/staging.spec.js'
    ]
    : [],
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:9004',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },

  webServer: {
    command: 'npm run start',
    url: 'http://localhost:9004',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    stdout: 'pipe',
    stderr: 'pipe'
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ]
});
