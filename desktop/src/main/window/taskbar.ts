import type { BrowserWindow } from 'electron'
import type { DownloadEvent } from '@shared/api'

/** Draws a running download on the taskbar button, and clears it at every kind of end. */
export function showOnTaskbar(
  window: Pick<BrowserWindow, 'setProgressBar'>,
  event: DownloadEvent,
): void {
  if (event.type !== 'progress') return window.setProgressBar(-1)
  const { percent } = event.progress
  // Without a known size, Windows only shows that something is going on.
  if (percent === null) return window.setProgressBar(2, { mode: 'indeterminate' })
  window.setProgressBar(percent / 100, { mode: 'normal' })
}
