import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { newsNow, onNews } from '@shared/ui/app/news'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useUndoStore } from '@shared/ui/common/undo-store'
import { useUnfinishedStore } from '@shared/ui/downloads/unfinished-store'
import { moveNext } from '../ui/motion'

const STORES = [
  useDownloadStore,
  useHistoryStore,
  useKeptStore,
  useQueueStore,
  useUndoStore,
  useUnfinishedStore,
]

/** What the first page has, and in which order. Progress and other words on it change nothing here. */
function order(): string {
  const { items, failed, filter, view } = useHistoryStore.getState()
  const { queue } = useQueueStore.getState()
  const ids = (list: readonly { id: number }[] | null | undefined) => list?.map(({ id }) => id)
  return JSON.stringify([
    useDownloadStore.getState().download.status,
    queue?.items.map(({ id, state }) => [id, state]),
    queue?.planned?.map(({ videoId, phase }) => [videoId, phase]),
    ids(useUnfinishedStore.getState().items),
    ids(useKeptStore.getState().lists),
    ids(items),
    ids(failed),
    [filter, view],
    useUndoStore.getState().removal !== null,
    newsNow(),
  ])
}

/**
 * Lets the parts of the first page move when something was added, moved or taken away. The stores say
 * so before React draws the change, which is when Android has to know. Answers how to end it.
 */
export function moveParts(): () => void {
  let last = order()
  const look = () => {
    const now = order()
    if (now !== last) moveNext()
    last = now
  }
  const ends = [...STORES.map((store) => store.subscribe(look)), onNews(look)]
  return () => ends.forEach((end) => end())
}
