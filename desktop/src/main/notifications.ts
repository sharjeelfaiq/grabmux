import type { BrowserWindow, Notification, NotificationConstructorOptions } from 'electron'
import { SOUND_EVENT } from '@shared/api'
import type { Notice } from '@shared/backend/notices'
import type { HowToTell } from '@shared/backend/options'
import { bringBack } from './window/bring-back'

type NoticeWindow = Pick<
  BrowserWindow,
  'isFocused' | 'isMinimized' | 'restore' | 'show' | 'focus' | 'webContents'
>
/** Where a click leads is decided by the one who tells it. */
export type WindowsNotice = Omit<Notice, 'page'>
export type Notify = (
  notice: WindowsNotice,
  open: (window: NoticeWindow) => void,
  /** Without it, the notification is shown without a sound. */
  how?: HowToTell,
) => void

/**
 * Shows Windows notifications while Grabmux is not in front. A click brings it there, and then
 * shows what the notification was about.
 *
 * Windows plays only its own sounds for an app that is not from its Store. So the notification is silent, and the window plays the sound of Grabmux, also while it is hidden.
 */
export function createNotifier(
  getWindow: () => NoticeWindow | undefined,
  create: (options: NotificationConstructorOptions) => Pick<Notification, 'on' | 'show'>,
): Notify {
  // Windows keeps old notifications, and one that was thrown away here ignores the click.
  const shown = new Set<unknown>()
  return ({ title, body }, open, { sound, mayShow } = { sound: null, mayShow: true }) => {
    const window = getWindow()
    if (!window) return
    const isInFront = window.isFocused()
    if (!isInFront && !mayShow) return
    if (!isInFront) {
      const notification = create({ title, body, silent: true })
      shown.add(notification)
      notification.on('click', () => {
        shown.delete(notification)
        const window = getWindow()
        if (!window) return
        bringBack(window)
        open(window)
      })
      notification.show()
    }
    if (sound) window.webContents.send(SOUND_EVENT, sound)
  }
}
