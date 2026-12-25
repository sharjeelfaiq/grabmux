import type { BrowserWindow, Notification } from 'electron'

type NoticeWindow = Pick<
  BrowserWindow,
  'isFocused' | 'isMinimized' | 'restore' | 'show' | 'focus' | 'webContents'
>

/**
 * Shows Windows notifications while Grabmux is not in front. A click brings it there, and then
 * shows what the notification was about.
 */
export function createNotifier(
  getWindow: () => NoticeWindow | undefined,
  create: (text: { title: string; body: string }) => Pick<Notification, 'on' | 'show'>,
): (text: { title: string; body: string }, open: (window: NoticeWindow) => void) => void {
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
      if (window.isMinimized()) window.restore()
      window.show()
      window.focus()
      open(window)
    })
    notification.show()
  }
}
