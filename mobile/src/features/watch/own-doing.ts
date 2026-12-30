import type { VideoPlayer } from 'expo-video'
import { AppState } from 'react-native'

/** Until then, what the player says can still be the answer to what the app has told it. */
const SETTLE_MS = 1000
let settledAt = 0
/** The player whose line a finger drags. */
let dragged: VideoPlayer | null = null

/** The app has just told the player to play or to pause. */
export const noteOwnDoing = () => void (settledAt = Date.now() + SETTLE_MS)
/** False when somebody else did it: a call, another app or a button on the headphones. */
export const isOwnDoing = () => dragged !== null || Date.now() < settledAt
/** Then the end is only a place under the finger. */
export const isDragged = (player: VideoPlayer) => dragged === player

/** A picture so near is good enough while a finger moves. */
const NEAR = { toleranceBefore: 1, toleranceAfter: 1 }
const EXACT = { toleranceBefore: 0, toleranceAfter: 0 }

/** Shows the picture of this second while a finger drags the line, and null ends it. Meanwhile nothing plays. */
export function drag(player: VideoPlayer, seconds: number | null): void {
  const isOn = seconds !== null
  if (isDragged(player) !== isOn) {
    noteOwnDoing()
    dragged = isOn ? player : null
    Object.assign(player, {
      seekTolerance: isOn ? NEAR : EXACT,
      scrubbingModeOptions: { scrubbingModeEnabled: isOn },
    })
  }
  if (isOn) Object.assign(player, { currentTime: seconds })
}
/** The page has gone meanwhile, and its player too. */
export const forgetDrag = () => void (dragged = null)

/** Expo starts a video again by itself when the user comes back to the app. */
export function watchReturn(leave: () => void): () => void {
  const app = AppState.addEventListener('change', (state) => {
    noteOwnDoing()
    if (state !== 'active') leave()
  })
  return () => app.remove()
}
