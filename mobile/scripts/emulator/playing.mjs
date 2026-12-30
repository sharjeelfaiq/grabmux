import { adb, APP, results, shell, size, sleep, until } from './phone.mjs'

/** Android's own list of what can be heard now. The screen itself changes all the time meanwhile. */
export function isPlaying() {
  const process = shell(`pidof ${APP} || true`).trim()
  // Android 10 writes "--" between the two.
  return new RegExp(`/${process} (-- )?state:started`).test(shell('dumpsys audio'))
}
export const plays = () => until(isPlaying, 'something is heard', 20)
/** A short clip that begins again is silent for a moment too, so nothing may be heard a little later either. */
export async function staysSilent() {
  if (isPlaying()) return false
  await sleep(800)
  return !isPlaying()
}
export const isSilent = () => until(staysSilent, 'nothing is heard', 20)

/**
 * A slow virtual phone may see no speed in it, and hears of the last part of it only when the finger is
 * gone. So it is much longer than the half of the screen that Android then wants. It stays between the
 * title and the position, where a finger does something else.
 */
export function swipe(way, share = 0.67, ms = 400) {
  const { width, height } = size()
  // On a phone held sideways, the position takes up more of the height. The way is shorter there, so the
  // finger is slower, and less of it is missing at its end.
  const isSideways = width > height
  const start = isSideways ? 0.76 : 0.84
  const end = Math.max(start - share, 0.17)
  const [low, high] = [Math.round(height * start), Math.round(height * end)]
  const [from, to] = way === 'up' ? [low, high] : [high, low]
  shell(`input swipe ${width >> 1} ${from} ${width >> 1} ${to} ${isSideways ? 3 * ms : ms}`)
}

/**
 * From a photo to the video after it. While Android makes the video ready, a slow virtual phone may lose a part of the
 * way of the finger, and the photo stays. A person would swipe again too.
 */
export async function swipeToSound() {
  for (let i = 0; i < 4; i++) {
    swipe('up', undefined, 1200)
    for (let k = 0; k < 16; k++) {
      if (isPlaying()) return
      await sleep(500)
    }
  }
  await plays()
}

/** What is on the screen while something moves. Only a person can judge these pictures. */
export function filmed(name, command) {
  const files = [1, 2, 3, 4].map((at) => `/sdcard/${name}-${at}.png`)
  shell(`${command} & ${files.map((file) => `screencap -p ${file}`).join('; ')}; wait`)
  for (const file of files) adb('pull', file, `${results}/pictures/`)
  shell(`rm -f ${files.join(' ')}`)
}
