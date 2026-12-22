import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication } from '@playwright/test'

export const projectRoot = join(import.meta.dirname, '../..')

// Programs that do not exist, so a test can never reach YouTube by mistake.
const none = { path: 'C:\\not-there\\none.exe', version: '1.0' }
const NO_PROGRAMS = JSON.stringify({ ytDlp: none, deno: none, ffmpeg: none, ffprobe: none })

const profiles: string[] = []
process.once('exit', () => {
  for (const profile of profiles) {
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    } catch {
      // Windows still uses a file. A leftover folder is no reason to fail.
    }
  }
})

/** A new empty folder, deleted when the tests are over. */
export function newProfile(): string {
  const profile = mkdtempSync(join(tmpdir(), 'grabmux-test-'))
  profiles.push(profile)
  return profile
}

// The window and the backend find no server at all, on any PC.
const NO_INTERNET = '--host-resolver-rules=MAP * ~NOTFOUND'

/** Starts the built app with its own empty profile, never the user's. */
export function launchApp(
  profile = newProfile(),
  extraArgs: string[] = [],
  testPrograms = NO_PROGRAMS,
  root = projectRoot,
): Promise<ElectronApplication> {
  return _electron.launch({
    args: [root, `--user-data-dir=${profile}`, NO_INTERNET, ...extraArgs],
    env: { ...(process.env as Record<string, string>), GRABMUX_TEST_PROGRAMS: testPrograms },
  })
}
