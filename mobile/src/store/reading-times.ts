import { useVideoStore } from '@shared/ui/video-store'
import { Platform } from 'react-native'
import { create } from 'zustand'

/**
 * Only in the test app: how long each step of reading a video took, for the owner to copy.
 * The lines never hold a link, an address or the title of a video.
 */
interface Reading {
  seconds: number
  text: string
}
export const useReadingTimes = create<{ readings: Reading[] }>(() => ({ readings: [] }))

const KEEP = 10
const STEP = /^\[debug\] Grabmux step (\d+) (.*)$/
const KEPT = /^\[debug\] Grabmux kept this: ([\w-]+)$/

let start = 0
let steps: string[] = []

const note = (text: string, at = Date.now()) => {
  if (start) steps.push(`${((at - start) / 1000).toFixed(2).padStart(6)}  ${text}`)
}

/** Hears every line of the logs, and takes only the ones about time. */
export function noteLine(line: string): void {
  if (line.startsWith('> ') && line.includes('--dump-single-json')) note('yt-dlp is being started')
  else if (line.startsWith('< ')) note('yt-dlp has ended')
  const [, at, step] = STEP.exec(line) ?? []
  if (step) note(step, Number(at))
  const [, kept] = KEPT.exec(line) ?? []
  if (kept) note(`kept from an earlier video: ${kept}`)
}

export function watchReadings(): void {
  useVideoStore.subscribe(({ state }, { state: before }) => {
    if (state === before) return
    if (state.status === 'loading') {
      start = Date.now()
      steps = []
    } else if (start && (state.status === 'ready' || state.status === 'failed')) {
      note(state.status === 'ready' ? 'the details are shown' : 'the reading failed')
      const seconds = (Date.now() - start) / 1000
      useReadingTimes.setState(({ readings }) => ({
        readings: [...readings, { seconds, text: steps.join('\n') }].slice(-KEEP),
      }))
      start = 0
    } else start = 0
  })
}

export function allReadings(): string {
  const { Model } = Platform.constants as { Model?: string }
  const texts = useReadingTimes
    .getState()
    .readings.map(({ seconds, text }, i) => `Video ${i + 1}: ${seconds.toFixed(1)} s\n${text}`)
  return [`Grabmux Test 5, Android API ${Platform.Version}, ${Model ?? '?'}`, ...texts].join('\n\n')
}
