import type { QueueState } from '@shared/api'
import { useDownloadStore } from './download-store'

type Item = QueueState['items'][number]

/** Saved ones are among the saved videos, unless there is something to say about them. */
const isListed = ({ state, notes, missingSubtitles, isHeldBack }: Item): boolean =>
  state === 'waiting' ||
  state === 'failed' ||
  (state === 'done' && (notes.length > 0 || missingSubtitles.length > 0 || isHeldBack))

/**
 * What both apps show under Next. The video that is being saved has a place of its own, but not
 * while a download that the user started outside the queue is still there.
 */
export function listedVideos({ items, isRunning }: QueueState, isPlaceTaken: boolean) {
  const waiting = items.filter(({ state }) => state === 'waiting')
  const ready = isPlaceTaken ? items.find(({ state }) => state === 'running') : undefined
  const next: Item | undefined =
    ready ?? (isRunning ? waiting.find(({ isStarted }) => isStarted) : waiting[0])
  return {
    rows: items.filter((item) => item === ready || isListed(item)),
    waiting,
    next,
    /** Some of them are not saved before the user starts the queue. */
    needsStart: waiting.some(({ isStarted }) => !isStarted),
  }
}

/** What the list says and offers, besides the button that the user pressed to change it. */
export function useNextList(queue: QueueState) {
  const isPlaceTaken = useDownloadStore(({ download }) => download.status === 'running')
  const { rows, waiting, next, needsStart } = listedVideos(queue, isPlaceTaken)
  const { isRunning, stop } = queue
  return {
    rows: rows.map((item) => ({
      item,
      isFirst: item === waiting[0],
      isLast: item === waiting.at(-1),
      isNext: item === next,
    })),
    canChange: waiting.length > 0,
    canChangeAll: waiting.length > 1,
    // After a stop, the button is beside the explanation.
    hasStart: needsStart && !(stop && !isRunning),
    startNote: isRunning
      ? 'The videos you did not start wait until you start the queue.'
      : 'The queue is not running. Videos are saved one at a time, from top to bottom.',
  }
}
