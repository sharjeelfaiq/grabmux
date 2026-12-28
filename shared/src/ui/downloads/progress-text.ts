import type { DownloadStep, Progress, RestartReason, SavedNote } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { formatDuration } from '@shared/common/format-duration'
import { formatTimeLeft } from '@shared/facts/downloads/format-time-left'

const STEP_NAMES: Record<DownloadStep, string> = {
  video: 'Downloading the video',
  audio: 'Downloading the sound',
  recording: 'Recording',
  merging: 'Joining picture and sound',
  checking: 'Checking the file',
  converting: 'Converting the sound',
  cutting: 'Cutting the part',
  removing: 'Leaving out the marked parts',
  splitting: 'Making a file for each chapter',
  subtitles: 'Adding the subtitles',
  files: 'Saving the files',
}

export const SAVED_NOTES: Record<SavedNote, string> = {
  'original-sound':
    'The sound could not be converted, so Grabmux saved the original sound. Nothing is missing from it.',
  'other-language':
    'This video does not have every language that you chose for the sound. Grabmux saved those that it has, or else its usual sound.',
  'other-picture':
    'This video has no version with everything that you chose for the picture and the file type. Grabmux saved the nearest one, without converting it.',
  'over-limit':
    'The file is larger than the size that you chose, because the video has no smaller version or the site was wrong about its size.',
  'not-exact':
    'The exact cut could not be made, so the file can begin a few seconds before the part. Nothing is missing from it.',
  'no-details':
    'The title, channel and date could not be written into the file. Its picture and sound are complete.',
  'no-chapters':
    'The chapters could not be written into the file. Its picture and sound are complete.',
  'not-split':
    'The video could not be split into its chapters, so Grabmux saved it as one file. Nothing is missing from it.',
  'no-sponsors':
    'SponsorBlock knows none of the parts that you chose in this video, so Grabmux saved it whole.',
  'sponsors-unknown':
    'SponsorBlock could not be reached, so Grabmux saved the whole video with everything in it.',
  'sponsors-left':
    'Not every marked part could be left out without converting the video, so the file still has some of them.',
  'live-lost':
    'The stream could not be reached any more, so the recording ends there. Everything before that was saved.',
  'live-gap':
    'The connection was gone for a while during the recording, so a piece of the stream is missing.',
  'live-limit': 'The recording ended at the limit that you chose.',
  'live-full': 'The recording ended early, because the drive was almost full.',
  'no-extras':
    'Not every file that you wanted beside the video could be saved. The video itself is complete.',
  'not-listed': 'The video is saved, but it could not be added to your list.',
  'not-listed-full':
    'The video is saved, but the drive is too full to add it to your list. Free some space.',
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

/** What is being done, how fast it is and how long it takes. The percentage stands beside it. */
export function progressText(progress: Progress | null): string {
  if (!progress) return 'Starting'
  const { step, bytesPerSecond, secondsLeft, retry, recorded } = progress
  if (retry) return `The connection was lost. Trying again (${retry.attempt} of ${retry.of}).`
  if (recorded?.waits) return 'Nothing new is coming from the stream. Grabmux waits for it.'
  if (recorded) return `Recording, ${formatBytes(recorded.bytes)} so far`
  return [
    STEP_NAMES[step],
    bytesPerSecond && `${formatBytes(bytesPerSecond)} per second`,
    secondsLeft !== null && formatTimeLeft(secondsLeft),
  ]
    .filter(Boolean)
    .join(', ')
}

/** The one thing about it that most people want to know. */
export function timeText(progress: Progress | null): string {
  if (!progress || progress.retry || progress.recorded || progress.secondsLeft === null) {
    return progress && !progress.retry && !progress.recorded
      ? STEP_NAMES[progress.step]
      : progressText(progress)
  }
  const left = formatTimeLeft(progress.secondsLeft)
  return left.charAt(0).toUpperCase() + left.slice(1)
}

/** On the picture: how much is done, or how much of a stream was recorded. */
export const amountText = (progress: Progress | null): string =>
  progress?.recorded ? formatDuration(progress.recorded.seconds) : percentText(percentOf(progress))

/** Before the first report nothing is known. Later, null means an unknown size. */
export const percentOf = (progress: Progress | null): number | null =>
  progress ? progress.percent : 0

/** For the small line on the pages that do not show the download itself. */
export function shortProgressText(progress: Progress | null): string {
  return [
    progress?.recorded && 'Recording',
    amountText(progress),
    progress?.secondsLeft != null && formatTimeLeft(progress.secondsLeft),
  ]
    .filter(Boolean)
    .join(', ')
}
