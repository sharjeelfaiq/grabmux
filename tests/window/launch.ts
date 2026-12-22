import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication } from '@playwright/test'

export const projectRoot = join(import.meta.dirname, '../..')

// Programs that do not exist, so a test can never reach YouTube by mistake.
const none = { path: 'none.exe', version: '1.0' }
const NO_PROGRAMS = JSON.stringify({ ytDlp: none, deno: none, ffmpeg: none, ffprobe: none })

export const newProfile = () => mkdtempSync(join(tmpdir(), 'grabmux-test-'))

/** Starts the built app with its own empty profile, never the user's. */
export function launchApp(
  profile = newProfile(),
  extraArgs: string[] = [],
  testPrograms = NO_PROGRAMS,
): Promise<ElectronApplication> {
  return _electron.launch({
    args: [projectRoot, `--user-data-dir=${profile}`, ...extraArgs],
    env: { ...(process.env as Record<string, string>), GRABMUX_TEST_PROGRAMS: testPrograms },
  })
}
