import type { BrowserWindow, Notification } from 'electron'
import type { Notice } from '@shared/backend/notices'
import { bringBack } from './window/bring-back'

type NoticeWindow = Pick<
  BrowserWindow,
  'isFocused' | 'isMinimized' | 'restore' | 'show' | 'focus' | 'webContents'
>
/** Where a click leads is decided by the one who tells it. */
export type WindowsNotice = Omit<Notice, 'page'>
export type Notify = (notice: WindowsNotice, open: (window: NoticeWindow) => void) => void

/**
 * Shows Windows notifications while Grabmux is not in front. A click brings it there, and then
 * shows what the notification was about.
 */
export function createNotifier(
  getWindow: () => NoticeWindow | undefined,
  create: (text: { title: string; body: string }) => Pick<Notification, 'on' | 'show'>,
): Notify {
  // Windows keeps old notifications, and one that was thrown away here ignores the click.
  const shown = new Set<unknown>()
  return ({ title, body }, open) => {
    const window = getWindow()
    if (!window || window.isFocused()) return
    const notification = create({ title, body })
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
}
