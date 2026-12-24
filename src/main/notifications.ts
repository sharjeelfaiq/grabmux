import type { BrowserWindow, Notification } from 'electron'
import type { DownloadEvent, NoticePage } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import { FAILURES } from '@shared/failures'
import type { QueueRun } from './queue/download-queue'

export interface Notice {
  title: string
  body: string
  /** Where a click leads. */
  page: NoticePage
}

/** What to say about a download without the queue. The user stopped a cancelled one. */
export function downloadNotice(title: string, event: DownloadEvent): Notice | undefined {
  if (event.type === 'finished')
    return { title: 'Saved and checked', body: title, page: 'download' }
  if (event.type !== 'failed') return undefined
  return {
    title: FAILURES[event.failure.kind].title,
    body: `Not saved: ${title}`,
    page: 'download',
  }
}

/** One message for the whole queue. Silent when the user removed everything. */
export function queueNotice({ saved, failed, stop }: QueueRun): Notice | undefined {
  const counts = [
    saved > 0 && `${countVideos(saved)} saved`,
    failed > 0 && `${failed} not saved`,
  ].filter((text) => text !== false)
  if (stop) {
    const reason = FAILURES[stop.failure.kind].title
    return { title: 'The queue stopped', body: [reason, ...counts].join('. '), page: 'queue' }
  }
  if (counts.length === 0) return undefined
  return { title: 'The queue has ended', body: counts.join(', '), page: 'queue' }
}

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
