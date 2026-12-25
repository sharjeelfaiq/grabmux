import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/window',
  timeout: 30_000,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  // Before the limit of the test, so that the message names the step.
  use: { actionTimeout: 10_000 },
})
