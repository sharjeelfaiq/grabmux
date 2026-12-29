import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'

export const projectRoot = join(import.meta.dirname, '../..')

// Programs that do not exist, so a test can never reach YouTube by mistake.
const none = { path: 'C:\\not-there\\none.exe', version: '1.0' }
const NO_PROGRAMS = JSON.stringify({ ytDlp: none, js: none, ffmpeg: none, ffprobe: none })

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
export const NO_INTERNET = '--host-resolver-rules=MAP * ~NOTFOUND'

/**
 * The computer of the tests has a mouse of its own, which can take the pointer away from what a test rests on. The
 * window does not hear it any more, only the one of the test.
 */
export const ignoreOwnMouse = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().forEach((window) => window.setIgnoreMouseEvents(true)),
  )

/**
 * Starts the built app with its own empty profile, never the user's. Notifications are
 * collected instead of appearing on the screen of the person who runs the tests.
 */
export async function launchApp(
  profile = newProfile(),
  extraArgs: string[] = [],
  testPrograms = NO_PROGRAMS,
  root = projectRoot,
  /** Runs before the app, like "-r" with a script. */
  first: string[] = [],
): Promise<ElectronApplication> {
  const app = await _electron.launch({
    args: [...first, root, `--user-data-dir=${profile}`, NO_INTERNET, ...extraArgs],
    env: {
      // A test may say something else, but never the PC on which it runs.
      GRABMUX_TEST_QUIET: 'free',
      ...(process.env as Record<string, string>),
      GRABMUX_TEST_PROGRAMS: testPrograms,
    },
  })
  // As with "Animation effects" off in Windows. The tests of the animations switch them on.
  const calm = (page: Page) =>
    void page.emulateMedia({ reducedMotion: 'reduce' }).catch(() => undefined)
  app.windows().forEach(calm)
  app.on('window', calm)
  await app.evaluate(({ Notification }) => {
    const shown: Electron.Notification[] = []
    Object.assign(globalThis, { shownNotifications: shown })
    Notification.prototype.show = function (this: Electron.Notification) {
      shown.push(this)
    }
  })
  return app
}
