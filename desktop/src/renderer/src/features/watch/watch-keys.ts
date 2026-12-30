import { leaveStep, turnWhole } from './whole-screen'
import { useEffect, type RefObject } from 'react'
import { turnFavourite } from '@shared/ui/saved/favourites'
import { useSubtitleStore } from '@shared/ui/watch/subtitle-store'
import { isFromHistory, useWatchStore } from '@shared/ui/watch/watch-store'

/** How far an arrow to the side goes, in seconds. */
const STEP = 5

/** The keys of the page Watch. Open menus, questions and fields keep theirs. */
export function useWatchKeys(video: RefObject<HTMLVideoElement | null>): void {
  useEffect(() => {
    const seek = (by: number) => {
      if (video.current) video.current.currentTime += by
    }
    const press = (event: KeyboardEvent) => {
      const { key, target, ctrlKey, altKey, metaKey, repeat } = event
      const isElsewhere =
        ctrlKey ||
        altKey ||
        metaKey ||
        document.querySelector('dialog[open], :popover-open') !== null ||
        (target instanceof HTMLInputElement && target.type !== 'range')
      if (isElsewhere) return
      const isOnControl = target instanceof HTMLButtonElement || target instanceof HTMLInputElement
      const { list, at, show, change, isPaused, isMuted, isBare } = useWatchStore.getState()
      const now = list?.[at]
      const isPhoto = now?.kind === 'photo'
      const run = {
        ArrowDown: () => show(at + 1),
        PageDown: () => show(at + 1),
        ArrowUp: () => show(at - 1),
        PageUp: () => show(at - 1),
        ArrowRight: () => seek(STEP),
        ArrowLeft: () => seek(-STEP),
        // A button in use answers to the space bar itself.
        ' ': isOnControl || isPhoto ? undefined : () => change({ isPaused: !isPaused }),
        m: () => change({ isMuted: !isMuted }),
        c: () => void useSubtitleStore.getState().turn(),
        // Without the heart in view, nobody would see that it was turned.
        h:
          now && isFromHistory(now) && !isBare
            ? () => void turnFavourite(now.item.id, (note) => change({ note }))
            : undefined,
        f: repeat ? undefined : turnWhole,
        F11: repeat ? undefined : turnWhole,
        Escape: leaveStep,
      }[key]
      if (!run) return
      event.preventDefault()
      run()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [video])
}
