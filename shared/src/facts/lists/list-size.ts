import { limitBytes } from '@shared/facts/video/choose-version'
import { isVideoChoice, isWithoutStreams, type QualityChoice } from '@shared/facts/video/quality'
import { bytesOfMade, madeSoundOf } from '@shared/facts/files/sound-format'

/**
 * How many kbit/s videos on YouTube usually have with their sound. A list does not say how large
 * its videos are, and reading each one would take far too long.
 */
const USUAL_KBPS: [resolution: number, kbps: number][] = [
  [2160, 14_000],
  [1440, 6500],
  [1080, 2300],
  [720, 1200],
  [480, 650],
  [0, 400],
]
const SOUND_KBPS = 130
/** H.264 needs more room for the same picture, and most videos have it up to 1080p. */
const COMPATIBLE_KBPS = 3200

function usualKbps(choice: QualityChoice): number {
  if (!isVideoChoice(choice)) return SOUND_KBPS
  if (choice.kind === 'compatible') return COMPATIBLE_KBPS
  // Most videos end at 1080p.
  const wanted = choice.kind === 'best' ? 1080 : choice.resolution
  return USUAL_KBPS.find(([resolution]) => wanted >= resolution)![1]
}

/**
 * What videos of these lengths take up together, roughly. A video without a known length counts
 * like the others. Null when no length is known, and
 * for files without their videos.
 */
export function roughSize(
  lengths: readonly (number | null)[],
  choice: QualityChoice,
): number | null {
  if (isWithoutStreams(choice)) return null
  const known = lengths.filter((seconds) => seconds !== null)
  if (known.length === 0) return null
  const made = madeSoundOf(choice)
  const kbps = usualKbps(choice)
  const most = isVideoChoice(choice) && choice.maxMb ? limitBytes(choice.maxMb) : Infinity
  const sizeOf = (seconds: number) =>
    made ? bytesOfMade(made, seconds)! : Math.min((kbps * 1000 * seconds) / 8, most)
  const all = known.reduce((sum, seconds) => sum + sizeOf(seconds), 0)
  return Math.round((all / known.length) * lengths.length)
}
