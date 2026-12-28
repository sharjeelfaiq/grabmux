import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { useWatchStore } from '@shared/ui/watch/watch-store'

/** On the whole screen, the buttons and the pointer go after so long without a move. */
const QUIET_MS = 3000

export const WHOLE_SCREEN = 'Whole screen'

const isWholeNow = () => document.fullscreenElement !== null
const follow = (hear: () => void) => {
  document.addEventListener('fullscreenchange', hear)
  return () => document.removeEventListener('fullscreenchange', hear)
}
export const useIsWhole = (): boolean => useSyncExternalStore(follow, isWholeNow)

/** Shows only the page Watch, from edge to edge, or the window as it was. */
export function turnWhole(): void {
  const page = document.querySelector('main')
  // It fails only when the page goes in this very moment.
  if (isWholeNow()) void leaveWhole()
  else void page?.requestFullscreen().catch(() => undefined)
}
export const leaveWhole = (): Promise<void> =>
  isWholeNow() ? document.exitFullscreen().catch(() => undefined) : Promise.resolve()

/** What Escape and the ways back do while watching: from the whole screen to the window, and then to the page before. */
export function leaveStep(): void {
  const { isBare, change, close } = useWatchStore.getState()
  if (isWholeNow()) void leaveWhole()
  else if (isBare) change({ isBare: false, note: null })
  else close()
}

/** Whether the user only watches now, so that nothing should lie on the picture. */
export function useIsQuiet(page: RefObject<HTMLElement | null>): boolean {
  const isWhole = useIsWhole()
  const mayRest = useWatchStore((state) => !state.isPaused && !state.areOptionsOpen)
  const [isQuiet, setIsQuiet] = useState(false)
  const canBe = isWhole && mayRest
  useEffect(() => {
    const room = page.current
    if (!canBe || !room) return
    const isBusy = () =>
      document.querySelector('dialog[open], [popover=auto]:popover-open') !== null ||
      room.querySelector(':focus-visible') !== null
    let timer: ReturnType<typeof setTimeout>
    const rest = () => {
      if (isBusy()) wake()
      else setIsQuiet(true)
    }
    const wake = () => {
      clearTimeout(timer)
      setIsQuiet(false)
      timer = setTimeout(rest, QUIET_MS)
    }
    const move = ({ movementX, movementY }: PointerEvent) => {
      // Windows also tells of a pointer that rests while something changes below it.
      if (movementX || movementY) wake()
    }
    wake()
    room.addEventListener('pointermove', move)
    room.addEventListener('focusin', wake)
    return () => {
      clearTimeout(timer)
      setIsQuiet(false)
      room.removeEventListener('pointermove', move)
      room.removeEventListener('focusin', wake)
    }
  }, [canBe, page])
  return isQuiet
}
