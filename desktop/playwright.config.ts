import { defineConfig } from '@playwright/test'

// The computers of GitHub are sometimes several times slower than a PC.
const isOnGitHub = Boolean(process.env['CI'])

export default defineConfig({
  testDir: 'tests/window',
  timeout: isOnGitHub ? 60_000 : 30_000,
  expect: { timeout: isOnGitHub ? 15_000 : 5_000 },
  forbidOnly: isOnGitHub,
  reporter: 'list',
  // Before the limit of the test, so that the message names the step.
  use: { actionTimeout: isOnGitHub ? 20_000 : 10_000 },
})
