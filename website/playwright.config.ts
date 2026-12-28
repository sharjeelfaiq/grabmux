import { defineConfig } from '@playwright/test'
import { TEST_PORT, TEST_SERVER } from './scripts/test-server'

const browser = process.env.BROWSER_FILE
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: {
    baseURL: TEST_SERVER,
    // Rarely, a page does not open on GitHub. This shows which request it waited for.
    trace: 'retain-on-failure',
    launchOptions: browser
      ? { executablePath: browser, args: ['--no-sandbox', '--headless=shell'] }
      : {},
  },
  // GitHub also uses the engines of Firefox and Safari.
  projects: (process.env.CI ? ['chromium', 'firefox', 'webkit'] : ['chromium']).map(
    (browserName) => ({ name: browserName, use: { browserName: browserName as 'chromium' } }),
  ),
  webServer: { command: 'node tests/serve.ts', port: TEST_PORT, reuseExistingServer: true },
})
