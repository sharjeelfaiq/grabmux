import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/packaged',
  timeout: 45_000,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
})
