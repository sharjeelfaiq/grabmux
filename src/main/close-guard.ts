import type { BrowserWindow } from 'electron'

interface Work {
  readonly isDownloading: boolean
  stopEverything(): Promise<void>
}

/** Asks before a download is lost, and stops all programs before the window closes. */
export function askBeforeClosing(
  window: Pick<BrowserWindow, 'on' | 'close'>,
  work: Work,
  confirm: () => Promise<boolean>,
): void {
  let state: 'open' | 'asking' | 'ready' = 'open'
  window.on('close', (event) => {
    if (state === 'ready') return
    event.preventDefault()
    if (state === 'asking') return
    state = 'asking'
    void (async () => {
      if (work.isDownloading && !(await confirm())) {
        state = 'open'
        return
      }
      await work.stopEverything().catch(() => undefined)
      state = 'ready'
      window.close()
    })()
  })
}
