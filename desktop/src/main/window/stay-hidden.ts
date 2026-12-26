import type { BrowserWindow } from 'electron'
import { APP_NAME } from '@shared/app-info'
import type { SettingsStore } from '@shared/backend/database/settings'
import type { Notify } from '../notifications'

export const HIDDEN_NOTICE = {
  title: `${APP_NAME} is still open`,
  body: 'You find it with the hidden icons beside the clock. A click on its icon brings the window back.',
}

/** A minimised window leaves the taskbar. Only the icon beside the clock is left. */
export function hideWhenMinimised(
  window: Pick<BrowserWindow, 'on' | 'hide'>,
  settings: Pick<SettingsStore, 'get' | 'set'>,
  notify: Notify,
): void {
  window.on('minimize', () => {
    window.hide()
    if (settings.get().hiddenNoticeRead) return
    settings.set({ hiddenNoticeRead: true })
    notify(HIDDEN_NOTICE, () => undefined)
  })
}
