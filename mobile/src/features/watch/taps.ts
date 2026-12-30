import { SKIPS, skipTo } from '@shared/ui/watch/skip'
import { useWatchStore } from '@shared/ui/watch/watch-store'
import { isEdge } from '@shared/ui/watch/watch-ways'
import type { VideoPlayer } from 'expo-video'
import { useEffect, useRef, useState } from 'react'
import { bringBack, isWhereTheyWere } from './leaving'

/** So long a tap at the side waits for a second one, in milliseconds. */
const WAIT_MS = 250
/** So long a further tap goes on from there, and the page says how far it went. */
const SAY_MS = 700

interface Skipped {
  /** Below zero when it went back. */
  seconds: number
  /** Where the finger was. */
  x: number
  y: number
}

/** A tap pauses and plays, or brings back the buttons that were there. Two at the left or right side go back or on, and each further one goes further. */
export function useTaps(player: VideoPlayer, width: number, isShown: boolean) {
  const [skipped, setSkipped] = useState<Skipped | null>(null)
  const last = useRef<{ side: number; from: number; seconds: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const rest = () => {
    clearTimeout(timer.current)
    last.current = null
    setSkipped(null)
  }
  // Another video has come, and what was meant for this one is over.
  useEffect(() => () => (clearTimeout(timer.current), void (last.current = null)), [isShown])

  const turn = (x: number, y: number) => {
    if (isWhereTheyWere(x, y)) return bringBack()
    const { isPaused, change } = useWatchStore.getState()
    change({ isPaused: !isPaused })
  }
  const tap = (x: number, y: number) => {
    const before = last.current
    rest()
    // What a screen reader presses has no place, and pauses at once.
    const side = isEdge(x, width) ? Math.sign(x - width / 2) : 0
    if (side === 0 || !(player.duration > 0)) return turn(x, y)
    if (before?.side !== side) {
      last.current = { side, from: player.currentTime, seconds: 0 }
      timer.current = setTimeout(() => {
        rest()
        turn(x, y)
      }, WAIT_MS)
      return
    }
    const seconds = before.seconds + SKIPS[side < 0 ? 0 : 1].by
    last.current = { ...before, seconds }
    skipTo(before.from + seconds, player.duration)
    setSkipped({ seconds, x, y })
    timer.current = setTimeout(rest, SAY_MS)
  }
  return { tap, rest, skipped }
}
