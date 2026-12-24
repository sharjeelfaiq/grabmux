import { defineConfig } from '@playwright/test'

const browser = process.env.BROWSER_FILE
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4180',
    launchOptions: browser
      ? { executablePath: browser, args: ['--no-sandbox', '--headless=shell'] }
      : {},
  },
  webServer: { command: 'node tests/serve.ts', port: 4180, reuseExistingServer: true },
})
