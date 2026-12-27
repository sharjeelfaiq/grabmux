import { defineConfig } from '@playwright/test'

const browser = process.env.BROWSER_FILE
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  testIgnore: process.env.LOOKS ? [] : ['looks.spec.ts'],
  fullyParallel: true,
  workers: process.env.CI ? 4 : 3,
  // On GitHub, a failure also stands on the page of the run.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:4180',
    // Rarely, a page does not open on GitHub. This shows which request it waited for.
    trace: 'retain-on-failure',
    launchOptions: browser
      ? { executablePath: browser, args: ['--no-sandbox', '--headless=shell'] }
      : {},
  },
  // GitHub also uses the engines of Firefox and Safari, each on a machine of its own.
  projects: ['chromium', ...(process.env.CI ? ['firefox', 'webkit'] : [])].map((browserName) => ({
    name: browserName,
    use: { browserName: browserName as 'chromium' },
  })),
  webServer: { command: 'node tests/serve.ts', port: 4180, reuseExistingServer: true },
})
