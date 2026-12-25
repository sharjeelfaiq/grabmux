import type { QueueState } from '@shared/api'

type Item = QueueState['items'][number]

/** What the page Queue shows about the waiting videos. */
export function waitingVideos({ items, isRunning }: QueueState) {
  const waiting = items.filter(({ state }) => state === 'waiting')
  const next: Item | undefined = isRunning ? waiting.find(({ isStarted }) => isStarted) : waiting[0]
  return {
    waiting,
    next,
    /** Some of them are not saved before the user starts the queue. */
    needsStart: waiting.some(({ isStarted }) => !isStarted),
  }
}
