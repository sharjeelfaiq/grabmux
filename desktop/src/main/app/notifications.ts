import type { BrowserWindow, Notification, NotificationConstructorOptions } from 'electron'
import { SOUND_EVENT } from '@shared/api'
import type { Notice } from '@shared/backend/app/notices'
import type { HowToTell } from '@shared/backend/options'
import type { AskQuiet } from './quiet'
import { bringBack } from '../window/bring-back'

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
 * Windows plays only its own sounds for an app that is not from its Store. So the notification is silent,
 * and the window plays the sound of Grabmux, also while it is hidden. If nobody knows whether that would
 * disturb, the notification has the sound of Windows, which knows when to be quiet.
 */
export function createNotifier(
  getWindow: () => NoticeWindow | undefined,
  create: (options: NotificationConstructorOptions) => Pick<Notification, 'on' | 'show'>,
  askQuiet: AskQuiet,
): Notify {
  // Windows keeps old notifications, and one that was thrown away here ignores the click.
  const shown = new Set<unknown>()
  const show = (notice: NotificationConstructorOptions, open: (window: NoticeWindow) => void) => {
    const notification = create(notice)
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
  const tell = async (...[{ title, body }, open, how]: Parameters<Notify>) => {
    const { sound, mayShow } = how ?? { sound: null, mayShow: true }
    const isBehind = () => getWindow()?.isFocused() === false
    // Asking takes a moment, so it is only done for what may be heard.
    const isHeard = sound !== null && (mayShow || !isBehind())
    const quiet = isHeard ? await askQuiet() : 'quiet'
    const window = getWindow()
    if (!window || (isBehind() && !mayShow)) return
    if (isBehind()) show({ title, body, silent: quiet !== 'unknown' }, open)
    if (sound && quiet === 'free') window.webContents.send(SOUND_EVENT, sound)
  }
  return (...input) => void tell(...input)
}
