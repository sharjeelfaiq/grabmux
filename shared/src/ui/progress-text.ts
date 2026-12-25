import type { DownloadStep, Progress, RestartReason, SavedNote } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { formatTimeLeft } from '@shared/format-time-left'

const STEP_NAMES: Record<DownloadStep, string> = {
  video: 'Video',
  audio: 'Audio',
  merging: 'Merging',
  checking: 'Checking',
  converting: 'Converting',
  subtitles: 'Subtitles',
}
export const stepName = (step: DownloadStep): string => STEP_NAMES[step]

export const SAVED_NOTES: Record<SavedNote, string> = {
  'original-sound':
    'The MP3 could not be made, so Grabmux saved the original sound. Nothing is missing from it.',
  'no-details':
    'The title, channel and date could not be written into the file. Its picture and sound are complete.',
  'no-chapters':
    'The chapters could not be written into the file. Its picture and sound are complete.',
  'no-cover':
    'The picture of the video could not be added as cover. Nothing else is missing from the file.',
}

export const RESTARTED: Record<RestartReason, string> = {
  changed:
    'The streams of this video have changed since the last attempt, so the download started again.',
  damaged: 'The unfinished files were damaged, so the download started again.',
}

const percentText = (percent: number | null): string =>
  percent === null ? 'Size unknown' : `${Math.floor(percent)}%`

/** Everything about a queued download in one line. */
export function progressText(progress: Progress): string {
  const { step, percent, bytesPerSecond, secondsLeft, retry } = progress
  if (retry) return `The connection was lost. Trying again (${retry.attempt} of ${retry.of}).`
  return [
    percentText(percent),
    stepName(step),
    bytesPerSecond && `${formatBytes(bytesPerSecond)} per second`,
    secondsLeft !== null && formatTimeLeft(secondsLeft),
  ]
    .filter(Boolean)
    .join(', ')
}

/** Before the first report nothing is known. Later, null means an unknown size. */
export const percentOf = (progress: Progress | null): number | null =>
  progress ? progress.percent : 0

/** For the small line that is on every page. */
export function shortProgressText(progress: Progress | null): string {
  return [
    percentText(percentOf(progress)),
    progress?.secondsLeft != null && formatTimeLeft(progress.secondsLeft),
  ]
    .filter(Boolean)
    .join(', ')
}

const STEPS: DownloadStep[] = ['video', 'audio', 'merging', 'checking', 'converting', 'subtitles']

export interface JoiningLinesProps {
  progress: Progress | null
  /** Sound on its own has nothing to join. */
  isSoundOnly: boolean
  isConverted: boolean
  hasSubtitles: boolean
}

const partOf = (progress: Progress | null): number =>
  progress?.step === 'converting' ? (progress.streamPercent ?? 0) / 100 : 0.5

/** How far the lines of the drawing are filled, in percent. */
export function joiningSteps(props: JoiningLinesProps) {
  const { progress, isSoundOnly, isConverted, hasSubtitles } = props
  /** What happens after the picture and the sound were joined. */
  const lastSteps: DownloadStep[] = [
    ...(isSoundOnly ? [] : (['merging'] as const)),
    'checking',
    ...(isConverted ? (['converting'] as const) : []),
    ...(hasSubtitles ? (['subtitles'] as const) : []),
  ]
  const current = progress?.step
  const now = current ? STEPS.indexOf(current) : -1
  const place = current ? lastSteps.indexOf(current) : -1
  return {
    current,
    lastSteps,
    filled: (step: DownloadStep): number => {
      const place = STEPS.indexOf(step)
      return place === now ? (progress?.streamPercent ?? 0) : place < now ? 100 : 0
    },
    // The other steps are short and tell no percentage, so the line only reaches their name.
    lastFilled: place < 0 ? 0 : ((place + partOf(progress)) / lastSteps.length) * 100,
  }
}
