import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication } from '@playwright/test'

export const projectRoot = join(import.meta.dirname, '../..')

export const newProfile = () => mkdtempSync(join(tmpdir(), 'grabmux-test-'))

/** Starts the built app with its own empty profile, never the user's. */
export function launchApp(
  profile = newProfile(),
  extraArgs: string[] = [],
  // An empty list of programs, so a test can never reach YouTube by mistake.
  testPrograms = '{}',
): Promise<ElectronApplication> {
  return _electron.launch({
    args: [projectRoot, `--user-data-dir=${profile}`, ...extraArgs],
    env: { ...(process.env as Record<string, string>), GRABMUX_TEST_PROGRAMS: testPrograms },
  })
}
