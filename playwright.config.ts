import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/window',
  timeout: 30_000,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
})
