import { APP, shell, until } from './phone.mjs'

/** Android's own list of what can be heard now. The screen itself changes all the time meanwhile. */
export function isPlaying() {
  const process = shell(`pidof ${APP} || true`).trim()
  // Android 10 writes "--" between the two.
  return new RegExp(`/${process} (-- )?state:started`).test(shell('dumpsys audio'))
}
export const plays = () => until(isPlaying, 'something is heard', 20)
export const isSilent = () => until(() => !isPlaying(), 'nothing is heard', 20)
