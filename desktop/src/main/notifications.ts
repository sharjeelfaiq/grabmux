import type { BrowserWindow, Notification } from 'electron'
import type { NoticePage } from '@shared/api'
import type { Notice } from '@shared/backend/notices'

type NoticeWindow = Pick<
  BrowserWindow,
  'isFocused' | 'isMinimized' | 'restore' | 'show' | 'focus' | 'webContents'
>

/** Shows Windows notifications while Grabmux is not in front. A click opens the right page. */
export function createNotifier(
  getWindow: () => NoticeWindow | undefined,
  create: (text: { title: string; body: string }) => Pick<Notification, 'on' | 'show'>,
  openPage: (window: NoticeWindow, page: NoticePage) => void,
): (notice: Notice) => void {
  // Windows keeps old notifications, and one that was thrown away here ignores the click.
  const shown = new Set<unknown>()
  return ({ title, body, page }) => {
    const window = getWindow()
    if (!window || window.isFocused()) return
    const notification = create({ title, body })
    shown.add(notification)
    notification.on('click', () => {
      shown.delete(notification)
      const window = getWindow()
      if (!window) return
      if (window.isMinimized()) window.restore()
      window.show()
      window.focus()
      openPage(window, page)
    })
    notification.show()
  }
}
