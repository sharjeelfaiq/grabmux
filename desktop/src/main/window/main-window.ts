import { app, type BrowserWindow } from 'electron'
import type { Backend } from '@shared/backend/backend'
import type { Crashes } from '@shared/backend/problems/crashes'
import type { SettingsStore } from '@shared/backend/database/settings'
import { askBeforeClosing } from './close-guard'
import { reviveWindow } from '../problems/crash-watch'
import { askToClose } from './dialogs'
import type { Notify } from '../app/notifications'
import { bringBack } from './bring-back'
import { HiddenIcon } from './hidden-icon'
import { openWindow } from './open-window'
import { hideWhenMinimised } from './stay-hidden'
import { giveKeys } from './window-keys'

/** What the window needs, once everything behind it runs. */
export interface Running {
  work: Backend
  crashes: Crashes
  settings: SettingsStore
  notify: Notify
}

interface MainWindow {
  window: BrowserWindow
  icon: HiddenIcon
}

/** The window with its icon beside the clock, where it goes when it is minimised or kept running. */
export function openMainWindow(
  address: string,
  { work, crashes, settings, notify }: Running,
): MainWindow {
  const window = openWindow(address)
  giveKeys(window, settings)
  reviveWindow(window, crashes)
  const doing = () => {
    if (work.isRecording) return 'recording'
    if (work.isDownloading) return 'download'
    return work.isCopying ? 'copying' : 'none'
  }
  const icon = new HiddenIcon({
    title: () => work.running.video?.title,
    open: () => bringBack(window),
    startQueue: () => void work['queue:start'](),
    exit: () => {
      // The question about what is still running needs its window.
      if (doing() !== 'none') bringBack(window)
      app.quit()
    },
  })
  hideWhenMinimised(window, settings, notify)
  const leave = askBeforeClosing(window, work, {
    whenClosed: () => settings.get().whenClosed,
    ask: () => askToClose(window, doing(), settings),
  })
  // The menu of the icon, an update and Windows itself have decided already.
  app.on('before-quit', leave)
  window.once('closed', () => {
    app.off('before-quit', leave)
    icon.remove()
  })
  return { window, icon }
}
