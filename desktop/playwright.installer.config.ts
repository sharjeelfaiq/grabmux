import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/installer',
  tsconfig: 'tsconfig.tests.json',
  forbidOnly: true,
  workers: 1,
  reporter: 'list',
})
