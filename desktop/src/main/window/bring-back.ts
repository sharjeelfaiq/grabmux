import type { BrowserWindow } from 'electron'

/** Shows the window as it was, from wherever it is. */
export function bringBack(
  window: Pick<BrowserWindow, 'isMinimized' | 'restore' | 'show' | 'focus'>,
): void {
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}
