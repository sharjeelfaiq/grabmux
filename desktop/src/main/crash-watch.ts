import { join } from 'node:path'
import { app, clipboard, dialog, type BrowserWindow } from 'electron'
import { Crashes } from '@shared/backend/problems/crashes'

/** So many crashes of the window within a minute mean that opening it again does not help. */
const MOST_CRASHES = 3
const CLOSE_TOGETHER_MS = 60_000

/**
 * Notes what goes wrong outside the page. Windows would show its own message for an error in the code
 * behind the window, full of paths that say nothing to the user.
 */
export function watchCrashes(window: () => BrowserWindow | undefined): Crashes {
  const crashes = new Crashes(join(app.getPath('userData'), 'crashes.jsonl'), app.getVersion())
  let isAsked = false
  process.on('uncaughtException', (error) => {
    void crashes.note('backend', error)
    if (isAsked || !window()) return
    isAsked = true
    void askToOpenAgain(crashes, window())
  })
  // Something that nobody waited for. The rest goes on, so there is nothing to ask.
  process.on('unhandledRejection', (reason) => void crashes.note('backend', reason))
  app.on('child-process-gone', (_event, { type, reason }) => {
    if (reason !== 'clean-exit') void crashes.note('system', `${type} process: ${reason}`)
  })
  return crashes
}

/** The downloads run outside the window, so they go on while it comes back. */
export function reviveWindow(window: BrowserWindow, crashes: Crashes): void {
  let earlier: number[] = []
  window.webContents.on('render-process-gone', (_event, { reason }) => {
    if (reason === 'clean-exit') return
    void crashes.note('system', `Window: ${reason}`)
    const now = Date.now()
    earlier = [...earlier.filter((at) => now - at < CLOSE_TOGETHER_MS), now]
    if (earlier.length > MOST_CRASHES) return void askToOpenAgain(crashes, undefined)
    window.webContents.reload()
  })
}

const QUESTION = {
  type: 'warning' as const,
  title: 'Grabmux',
  message: 'Something went wrong in Grabmux',
  detail:
    'Your saved videos are not affected. Open Grabmux again, and it offers to go on with what it was saving.\n\nThe report has no links and no names of videos. Nothing is sent.',
  buttons: ['Open again', 'Copy report', 'Not now'],
  defaultId: 0,
  cancelId: 2,
  noLink: true,
}

async function askToOpenAgain(crashes: Crashes, window: BrowserWindow | undefined) {
  const ask = () =>
    window && !window.isDestroyed()
      ? dialog.showMessageBox(window, QUESTION)
      : dialog.showMessageBox(QUESTION)
  let { response } = await ask()
  while (response === 1) {
    clipboard.writeText(await crashes.report())
    ;({ response } = await ask())
  }
  if (response !== 0) return
  app.relaunch()
  app.exit()
}
