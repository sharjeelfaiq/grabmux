import { TIME_OVER } from '@shared/backend/connection'
import type { DownloadEvent, NoticePage } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import { explain } from '@shared/failures'
import type { QueueRun } from '@shared/backend/queue/queue-parts'
import { CONNECTION } from '@platform/system'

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
    title: explain(event.failure.kind, event.failure.site).title,
    body: `Not saved: ${title}`,
    page: 'download',
  }
}

/** Shown once when downloads begin to wait. */
export const holdNotice = (isTimeOver: boolean): Notice =>
  isTimeOver
    ? { title: 'Downloads are paused', body: TIME_OVER, page: 'queue' }
    : {
        title: `Downloads wait for ${CONNECTION}`,
        body: 'They go on by themselves while Grabmux is open. You can also allow one in the queue.',
        page: 'queue',
      }

/** One message for the whole queue. Silent when the user removed everything. */
export function queueNotice({ saved, failed, stop, isPaused }: QueueRun): Notice | undefined {
  const counts = [
    saved > 0 && `${countVideos(saved)} saved`,
    failed > 0 && `${failed} not saved`,
  ].filter((text) => text !== false)
  if (stop) {
    const reason = explain(stop.failure.kind, stop.failure.site).title
    return { title: 'The queue stopped', body: [reason, ...counts].join('. '), page: 'queue' }
  }
  if (isPaused) {
    const body = [...counts, 'What is unfinished was kept'].join('. ')
    return { title: 'The queue was paused, as you wanted', body, page: 'queue' }
  }
  if (counts.length === 0) return undefined
  return { title: 'The queue has ended', body: counts.join(', '), page: 'queue' }
}
