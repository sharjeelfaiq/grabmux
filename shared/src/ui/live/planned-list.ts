import type { Planned } from '@shared/facts/live/planned'
import { linkTo } from '@shared/facts/sites/video-link'
import { plannedTexts, usePlannedStore } from './planned-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { words } from '@shared/ui/common/words'

/** Streams and premieres that have not started yet, or that Grabmux could not get. */
export function usePlannedList() {
  const items = useQueueStore(({ queue }) => queue?.planned) ?? []
  const remove = usePlannedStore((state) => state.remove)
  const changeLink = useVideoStore((state) => state.changeLink)
  const rowOf = (item: Planned) => {
    const { videoId, title, phase } = item
    const open = () => {
      remove(videoId)
      changeLink(linkTo(videoId), true)
    }
    const isOver = phase === 'over'
    return {
      ...{ videoId, title, ...plannedTexts(item) },
      open: isOver ? open : undefined,
      remove: () => remove(videoId),
      removeLabel: isOver ? 'Remove' : 'Stop waiting',
    }
  }
  const isWaiting = items.some(({ phase }) => phase !== 'over')
  return { rows: items.map(rowOf), note: isWaiting ? words.untilPlanned : null }
}
export type PlannedRow = ReturnType<typeof usePlannedList>['rows'][number]
