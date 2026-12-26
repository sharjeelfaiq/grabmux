import { useDownloadStore } from './download-store'
import { useHistoryStore } from './history-store'
import { useKeptStore } from './kept-store'
import { listedVideos } from './queue-view'
import { useQueueStore } from './queue-store'
import { useRunningNow } from './running-now'
import { useUnfinishedStore } from './unfinished-store'

/** Which parts the page Home has now. */
export function useHome() {
  const { items, failed, problem } = useHistoryStore()
  const { queue, problem: queueProblem } = useQueueStore()
  const unfinished = useUnfinishedStore((state) => state.items)
  const download = useDownloadStore((state) => state.download)
  const hasKept = useKeptStore(({ lists }) => lists.length > 0)
  const hasNow = useRunningNow() !== null
  const hasPlanned = (queue?.planned?.length ?? 0) > 0
  const hasNext =
    queue !== null && listedVideos(queue, download.status === 'running').rows.length > 0
  const isEmpty =
    items?.length === 0 &&
    failed.length === 0 &&
    unfinished.length === 0 &&
    !hasKept &&
    !hasNow &&
    !hasNext &&
    !hasPlanned &&
    !queueProblem &&
    // While a download starts, the panel for it is still open.
    (download.status === 'starting' || (download.status === 'idle' && !download.note))
  return {
    queue,
    hasNow,
    hasNext,
    /** Both lists have answered. If one cannot, the page says why. */
    isLoaded: (items !== null || problem !== null) && (queue !== null || queueProblem !== null),
    /** Nothing was ever saved here, or the list was cleared. */
    isFirst: isEmpty,
  }
}

/**
 * Calls back when the user has started a download or added videos. The page shows both at its top,
 * and the user may be far down in the list. Answers how to end it.
 */
export function onStarted(show: () => void): () => void {
  const isRunning = () => useDownloadStore.getState().download.status === 'running'
  let wasRunning = isRunning()
  const ends = [
    useDownloadStore.subscribe(() => {
      if (isRunning() && !wasRunning) show()
      wasRunning = isRunning()
    }),
    useQueueStore.subscribe(({ added }, before) => {
      if (added && added !== before.added) show()
    }),
  ]
  return () => ends.forEach((end) => end())
}
