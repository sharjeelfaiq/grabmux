import type { QueueState } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { countVideos } from '@shared/common/count-videos'

interface Going {
  title: string | undefined
  /** Null while the size is unknown. */
  percent: number | null
  queue: QueueState | undefined
}

/** Windows cuts the text of an icon after 127 characters. */
const MOST_OF_TITLE = 60

const waitingIn = (queue: QueueState | undefined) =>
  queue?.items.filter(({ state }) => state === 'waiting').length ?? 0

/** What Windows says when the mouse is on the icon. */
export function iconText({ title, percent, queue }: Going): string {
  const lines: string[] = [APP_NAME]
  if (title !== undefined) {
    const name = title.length > MOST_OF_TITLE ? `${title.slice(0, MOST_OF_TITLE - 1)}…` : title
    lines.push(percent === null ? `Saving: ${name}` : `${Math.floor(percent)}%: ${name}`)
  }
  const waiting = waitingIn(queue)
  if (waiting > 0) lines.push(`Waiting: ${countVideos(waiting)}`)
  return lines.join('\n')
}

export const mayStart = (queue: QueueState | undefined) =>
  queue !== undefined && !queue.isRunning && waitingIn(queue) > 0
