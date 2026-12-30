import { useWatchStore } from './watch-store'

/** So many seconds the two buttons under Options go, and on the phone a double tap and each further one. */
const SKIP = 10
/** So near to the end the picture is still that of this video. */
const BEFORE_END = 0.1

export const SKIPS = [
  { by: -SKIP, name: `Back ${SKIP} seconds` },
  { by: SKIP, name: `Forward ${SKIP} seconds` },
] as const
export const FILL_SCREEN = 'Fill the screen'

/** Goes there, but not out of the video. At its end it stops, and no other one begins. */
export function skipTo(wanted: number, all: number): void {
  if (!(all > 0)) return
  const seconds = Math.min(Math.max(wanted, 0), all - BEFORE_END)
  const isEnd = wanted >= all
  useWatchStore.setState({ goTo: { seconds }, from: null, ...(isEnd && { isPaused: true }) })
  // The player says it only when it has arrived, and the user may leave before.
  useWatchStore.getState().tell(seconds, all)
}
