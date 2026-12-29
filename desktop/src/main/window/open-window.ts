import { join } from 'node:path'
import { BrowserWindow, nativeTheme, screen, systemPreferences } from 'electron'
import { APP_NAME } from '@shared/app-info'
import { blockNavigation, secureWebPreferences } from './security'
import { offerTextMenu } from './text-menu'
import { windowColours } from './window-colours'
import { MIN_SIZE, startSize } from './window-size'

function coloursNow() {
  // Without the last two digits, which say how much shines through.
  const colour = (name: 'window' | 'window-text') => systemPreferences.getColor(name).slice(0, 7)
  return windowColours(
    nativeTheme.shouldUseDarkColors,
    nativeTheme.inForcedColorsMode
      ? { background: colour('window'), foreground: colour('window-text') }
      : undefined,
  )
}

/** Makes the window, which appears once the page has something to show. */
export function openWindow(address: string): BrowserWindow {
  const window = new BrowserWindow({
    title: APP_NAME,
    ...startSize(screen.getPrimaryDisplay().workAreaSize),
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    show: false,
    autoHideMenuBar: true,
    // The page fills the whole window, and Windows draws its three buttons on top.
    titleBarStyle: 'hidden',
    ...coloursNow(),
    webPreferences: {
      ...secureWebPreferences,
      preload: join(import.meta.dirname, '../preload/index.cjs'),
    },
  })
  const recolour = () => {
    const { backgroundColor, titleBarOverlay } = coloursNow()
    window.setBackgroundColor(backgroundColor)
    window.setTitleBarOverlay(titleBarOverlay)
  }
  nativeTheme.on('updated', recolour)
  window.once('closed', () => nativeTheme.off('updated', recolour))
  blockNavigation(window.webContents)
  offerTextMenu(window)
  window.once('ready-to-show', () => window.show())
  void window.loadURL(address)
  return window
}
