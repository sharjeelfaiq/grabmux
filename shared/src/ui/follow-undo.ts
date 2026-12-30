import { useAppStore } from '@shared/ui/app/app-store'
import { useUndoStore } from '@shared/ui/common/undo-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useChoiceStore } from '@shared/ui/saved/choice-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useWatchStore } from '@shared/ui/watch/watch-store'

/**
 * Closes the line with Undo when the user turns to something else: another page, a video, or several of them. It also
 * gives its place to newer news.
 * Answers how to end it.
 */
export function followUndo(): () => void {
  const { close } = useUndoStore.getState()
  const ends = [
    useAppStore.subscribe(({ page, part }, before) => {
      if (page !== before.page || part !== before.part) close()
    }),
    useVideoStore.subscribe(({ state }, before) => {
      if (state.status !== 'empty' && before.state.status === 'empty') close()
    }),
    useQueueStore.subscribe(({ added }, before) => {
      if (added && added !== before.added) close()
    }),
    useWatchStore.subscribe(({ list }, before) => {
      if (list && !before.list) close()
    }),
    useChoiceStore.subscribe(({ chosen }, before) => {
      if (chosen.size > 0 && before.chosen.size === 0) close()
    }),
  ]
  return () => ends.forEach((end) => end())
}
