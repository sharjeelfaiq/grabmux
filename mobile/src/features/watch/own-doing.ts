import { AppState } from 'react-native'

/** Until then, what the player says can still be the answer to what the app has told it. */
const SETTLE_MS = 1000
let settledAt = 0

/** The app has just told the player to play or to pause. */
export const noteOwnDoing = () => void (settledAt = Date.now() + SETTLE_MS)
/** False when somebody else did it: a call, another app or a button on the headphones. */
export const isOwnDoing = () => Date.now() < settledAt

/** Expo starts a video again by itself when the user comes back to the app. */
export function watchReturn(leave: () => void): () => void {
  const app = AppState.addEventListener('change', (state) => {
    noteOwnDoing()
    if (state !== 'active') leave()
  })
  return () => app.remove()
}
