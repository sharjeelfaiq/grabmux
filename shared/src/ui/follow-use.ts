import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { generalOf } from '@shared/ui/video/preset-choices'
import { useAppStore } from '@shared/ui/app/app-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useWatchStore } from '@shared/ui/watch/watch-store'

/**
 * Tells the hints what the user does. A hint is only looked for after something was done, so none
 * comes at the start. Answers how to end it.
 */
export function followUse(): () => void {
  const { note, look } = useGuideStore.getState()
  /** The user has started or collected the video that is shown. */
  const noteChoices = () => {
    const { state, isChanged, ...choices } = useVideoStore.getState()
    if (state.status !== 'ready') return
    void note({ did: 'choose', wish: isChanged ? generalOf({ ...choices, isChanged }) : null })
  }
  /** A hint that waits may not be needed any more. */
  const lookAgain = () => {
    if (useGuideStore.getState().hint) void look()
  }
  const ends = [
    useVideoStore.subscribe(({ pasted }, before) => {
      if (pasted && pasted !== before.pasted) void note({ did: 'paste', links: pasted.links })
    }),
    useDownloadStore.subscribe(({ download }, before) => {
      if (download.status === 'starting' && before.download.status !== 'starting') noteChoices()
    }),
    useQueueStore.subscribe(({ added }, before) => {
      if (added && added !== before.added) noteChoices()
    }),
    useWatchStore.subscribe(({ list, at, way, hasSeenWays }, before) => {
      if (list && !before.list && list[at]?.kind === 'video') {
        void note({ did: 'watch', knowsWays: false })
      }
      const isNext = way !== null && before.way === null
      if (isNext || (hasSeenWays && !before.hasSeenWays)) {
        void note({ did: 'watch', knowsWays: true })
      }
    }),
    useHistoryStore.subscribe(({ items }, before) => {
      if (items && before.items && items.length > before.items.length) void look()
    }),
    useKeptStore.subscribe(({ lists }, before) => {
      if (lists.length !== before.lists.length) lookAgain()
    }),
    useCollectionStore.subscribe(({ list }, before) => {
      if (list.length !== before.list.length) lookAgain()
    }),
    useAppStore.subscribe(({ settings }, before) => {
      if (settings?.presets.length !== before.settings?.presets.length) lookAgain()
    }),
  ]
  return () => ends.forEach((end) => end())
}
