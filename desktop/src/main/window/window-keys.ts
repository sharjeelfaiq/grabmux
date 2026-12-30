import { app, Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import type { SettingsStore } from '@shared/backend/database/settings'
import { WINDOW_ZOOM } from '@shared/messages/settings'

/** One step, as in Chromium: about 10 percent. */
const STEP = 0.5

/**
 * The keys that belong to the window, and its size. Its menu is never seen, because the page fills the whole window. The
 * one that Electron brings can load the page again, and what was typed would be lost, so only development has that key.
 * Electron does not always keep the size when Grabmux ends soon, so it is a setting.
 */
export function giveKeys(
  { webContents }: { webContents: Pick<BrowserWindow['webContents'], 'on' | 'setZoomLevel'> },
  settings: Pick<SettingsStore, 'get' | 'set'>,
  isDevelopment = !app.isPackaged,
): void {
  const show = () => webContents.setZoomLevel(settings.get().windowZoom)
  const zoomTo = (level: number) => {
    const windowZoom = Math.min(Math.max(level, WINDOW_ZOOM.least), WINDOW_ZOOM.most)
    settings.set({ windowZoom })
    show()
  }
  const by = (step: number) => () => zoomTo(settings.get().windowZoom + step)
  const keys: [accelerator: string, click: () => void][] = [
    // Plus with and without Shift, and the keys of the number pad.
    ['Ctrl+Plus', by(STEP)],
    ['Ctrl+=', by(STEP)],
    ['Ctrl+numadd', by(STEP)],
    ['Ctrl+-', by(-STEP)],
    ['Ctrl+numsub', by(-STEP)],
    ['Ctrl+0', () => zoomTo(0)],
    ['Ctrl+num0', () => zoomTo(0)],
  ]
  const view: MenuItemConstructorOptions[] = [
    ...keys.map(([accelerator, click]) => ({ label: accelerator, accelerator, click })),
    { role: 'togglefullscreen' },
  ]
  if (isDevelopment) view.push({ role: 'reload' }, { role: 'toggleDevTools' })
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'editMenu' },
      { label: 'View', submenu: view },
      { role: 'windowMenu' },
    ]),
  )
  webContents.on('dom-ready', show)
}
