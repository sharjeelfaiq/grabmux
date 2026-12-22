import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/installer',
  forbidOnly: true,
  workers: 1,
  reporter: 'list',
})
