import { bytesOfMade, madeSoundOf } from '@shared/facts/files/sound-format'
import { versionFor } from '@shared/facts/video/choose-version'
import {
  isVideoChoice,
  isWithoutStreams,
  nearestResolution,
  type QualityChoice,
} from '@shared/facts/video/quality'
import { wantedSounds } from '@shared/facts/video/sound-languages'
import { inOneLanguage } from './list-sounds'
import type { VideoDetails } from './parse-details'
import { bestAudio, listCompatible, listQualities, listVersions, soundsOf } from './qualities'

/**
 * Free space a download needs, or null if unknown. The streams stay on the drive
 * until the merged file has been checked, so a video needs its size twice.
 */
export function estimateSpaceNeeded(details: VideoDetails, choice: QualityChoice): number | null {
  const bytes = estimateDownload(details, choice)
  const made = madeSoundOf(choice)
  if (made) {
    // The original stays until the new one has been checked.
    const converted = bytesOfMade(made, details.durationSeconds)
    return bytes === null || converted === null ? null : bytes + converted
  }
  return bytes !== null && choice.kind !== 'audio' ? bytes * 2 : bytes
}

/** What has to be downloaded for it. */
export function estimateDownload(details: VideoDetails, choice: QualityChoice): number | null {
  if (isWithoutStreams(choice)) return null
  const { found } = wantedSounds(soundsOf(details), choice.sounds ?? [])
  const [first, ...others] = choice.kind === 'audio' ? found.slice(0, 1) : found
  if (!first) return estimateUsual(details, choice)
  const extra = others.reduce((sum, track) => sum + (track.estimatedBytes ?? 0), 0)
  const own = { ...details, formats: inOneLanguage(details.formats, first.id) }
  return [estimateUsual(own, choice, extra), ...others.map((track) => track.estimatedBytes)].reduce(
    (sum, bytes) => (sum === null || bytes === null ? null : sum + bytes),
  )
}

function estimateUsual(
  details: VideoDetails,
  choice: QualityChoice,
  extraBytes = 0,
): number | null {
  if (!isVideoChoice(choice)) {
    const wanted = 'format' in choice && choice.format === 'm4a' ? choice.format : undefined
    return bestAudio(details, wanted)?.estimatedBytes ?? null
  }
  const hasWish = choice.maxMb !== undefined || (choice.kind !== 'compatible' && choice.picture)
  if (hasWish) {
    return versionFor(listVersions(details), choice, extraBytes).version?.estimatedBytes ?? null
  }
  const qualities = choice.kind === 'compatible' ? listCompatible(details) : listQualities(details)
  const resolution =
    choice.kind === 'resolution'
      ? nearestResolution(
          choice.resolution,
          qualities.map((quality) => quality.resolution),
        )
      : qualities[0]?.resolution
  return qualities.find((quality) => quality.resolution === resolution)?.estimatedBytes ?? null
}
