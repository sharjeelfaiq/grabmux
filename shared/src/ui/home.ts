import { useAppStore, type HomePart } from '@shared/ui/app/app-store'
import { useDownloadStore, type DownloadState } from '@shared/ui/downloads/download-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { listedVideos } from '@shared/ui/queue/queue-view'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import { useUnfinishedStore } from '@shared/ui/downloads/unfinished-store'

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

/** Where the news is that a notification told: with the downloads, or with what they became. */
export function partWithNews(): HomePart {
  const { queue } = useQueueStore.getState()
  const { status } = useDownloadStore.getState().download
  // The one that the queue saves now is not a row, also when it is the last.
  const isListed =
    queue !== null &&
    (queue.items.some(({ state }) => state === 'running') ||
      listedVideos(queue, false).rows.length > 0)
  return isListed || status === 'running' || status === 'failed' ? 'downloading' : 'saved'
}

/** Nothing is being saved, nothing waits, and there is no news about it. */
export function useIsQuiet(): boolean {
  const { hasNow, hasNext } = useHome()
  const { status } = useDownloadStore((state) => state.download)
  return !hasNow && !hasNext && (status === 'idle' || status === 'starting')
}

/** How many videos the page of the downloads has to show, besides the one that is being saved. */
export function useWaitingCount(): number {
  const queue = useQueueStore((state) => state.queue)
  const isPlaceTaken = useDownloadStore(({ download }) => download.status === 'running')
  const unfinished = useUnfinishedStore((state) => state.items.length)
  if (!queue) return unfinished
  return listedVideos(queue, isPlaceTaken).rows.length + unfinished
}

/** Nothing is being saved, and nothing went wrong. */
const isResting = (download: DownloadState) => download.status === 'idle' && !download.refusal

/**
 * Calls back when the user has started a download, added videos or lets Grabmux wait for one, so that
 * the page can show it. The user may be somewhere else. While they watch something, the queue goes on
 * without taking it away. Answers how to end it.
 */
export function onStarted(open: (where: 'downloads' | 'planned') => void): () => void {
  const show: typeof open = (where) => {
    if (useAppStore.getState().page !== 'watch') open(where)
  }
  const isRunning = () => useDownloadStore.getState().download.status === 'running'
  let wasRunning = isRunning()
  const ends = [
    useDownloadStore.subscribe(({ download }, before) => {
      // One that has to wait for another connection is in the queue at once, and never runs.
      const waits = before.download.status === 'starting' && isResting(download)
      if ((isRunning() && !wasRunning) || waits) show('downloads')
      wasRunning = isRunning()
    }),
    useQueueStore.subscribe(({ added, queue }, before) => {
      if (added && added !== before.added) show('downloads')
      if (!queue || !before.queue) return
      const hasMore = (list: 'planned' | 'reminders') =>
        (queue[list]?.length ?? 0) > (before.queue?.[list]?.length ?? 0)
      if (hasMore('planned')) show('planned')
      else if (hasMore('reminders')) show('downloads')
    }),
  ]
  return () => ends.forEach((end) => end())
}
