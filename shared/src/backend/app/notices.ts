import { LOST, TIME_OVER, type ConnectionGuard } from '@shared/backend/internet/connection'
import type { DownloadEvent, NoticePage } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { explain, type FailureKind } from '@shared/facts/problems/failures'
import type { QueueRun } from '@shared/backend/queue/queue-parts'
import type { Moment } from '@shared/facts/app/sounds'
import { CONNECTION } from '@platform/system'

export interface Notice {
  title: string
  body: string
  /** Where a click leads. */
  page: NoticePage
  /** Decides about the sound. */
  moment: Moment
  /** The same one several times in a row is heard once. */
  problem?: FailureKind
  /** The only one that it is about. Android has buttons for it there. */
  video?: { id: string; file?: string }
}

/** What to say about a download without the queue. The user stopped a cancelled one. */
export function downloadNotice(
  { id, title }: { id: string; title: string },
  event: DownloadEvent,
): Notice | undefined {
  if (event.type === 'finished')
    return {
      title: 'Saved and checked',
      body: title,
      page: 'download',
      moment: 'A download or a recording was saved',
      video: { id, file: event.file },
    }
  if (event.type !== 'failed') return undefined
  return {
    title: explain(event.failure.kind, event.failure.site).title,
    body: `Not saved: ${title}`,
    page: 'download',
    moment: 'A download was not saved',
    problem: event.failure.kind,
    video: { id },
  }
}

/** Shown once when downloads begin to wait. */
export function holdNotice({
  isTimeOver,
  isLost,
}: Pick<ConnectionGuard, 'isTimeOver' | 'isLost'>): Notice {
  if (isLost)
    return {
      title: 'Downloads wait for the internet',
      body: `${LOST} They go on by themselves when it is back.`,
      page: 'queue',
      moment: 'Downloads wait, and go on by themselves',
    }
  return isTimeOver
    ? {
        title: 'Downloads are paused',
        body: TIME_OVER,
        page: 'queue',
        moment: 'Android lets nothing begin or go on until Grabmux is opened',
      }
    : {
        title: `Downloads wait for ${CONNECTION}`,
        body: 'They go on by themselves while Grabmux is open. You can also allow one in the queue.',
        page: 'queue',
        moment: 'Downloads wait, and go on by themselves',
      }
}

/** One message for the whole queue. Silent when the user removed everything. */
export function queueNotice({ saved, failed, stop, isPaused }: QueueRun): Notice | undefined {
  const counts = [
    saved > 0 && `${countVideos(saved)} saved`,
    failed > 0 && `${failed} not saved`,
  ].filter((text) => text !== false)
  if (stop) {
    const reason = explain(stop.failure.kind, stop.failure.site).title
    const body = [reason, ...counts].join('. ')
    const problem = stop.failure.kind
    return { title: 'The queue stopped', body, page: 'queue', moment: 'The queue stopped', problem }
  }
  if (isPaused) {
    const body = [...counts, 'What is unfinished was kept'].join('. ')
    return {
      title: 'The queue was paused, as you wanted',
      body,
      page: 'queue',
      moment: 'The queue pauses at the chosen time',
    }
  }
  if (counts.length === 0) return undefined
  return {
    title: 'The queue has ended',
    body: counts.join(', '),
    page: 'queue',
    moment: failed > 0 ? 'The queue ended, and some were not saved' : 'The whole queue was saved',
  }
}
