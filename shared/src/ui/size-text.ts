import type { Video } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { mp3Bytes, mp3LevelOf, nearestResolution, type QualityChoice } from '@shared/quality'

export const sizeText = (bytes: number | null | undefined) =>
  bytes ? `about ${formatBytes(bytes)}` : 'size unknown'

/** What the choice takes up, as far as YouTube says. */
export function estimatedBytes(video: Video, choice: QualityChoice): number | null | undefined {
  const { qualities, compatible, audio, audioM4a } = video
  switch (choice.kind) {
    case 'best':
      return qualities[0]?.estimatedBytes
    case 'resolution': {
      const available = qualities.map(({ resolution }) => resolution)
      const used = nearestResolution(choice.resolution, available)
      return qualities.find(({ resolution }) => resolution === used)?.estimatedBytes
    }
    case 'compatible':
      return compatible?.estimatedBytes
    case 'audio': {
      const level = mp3LevelOf(choice)
      if (level) return mp3Bytes(level, video.durationSeconds)
      return (choice.format ? audioM4a : audio)?.estimatedBytes
    }
  }
}

/** Shown in the list before the user has picked a resolution. */
const USUAL_RESOLUTION = 1080

/** The resolution that the list shows, which may not be the one that the user wants. */
export function shownResolution({ qualities }: Video, choice: QualityChoice) {
  const wanted = choice.kind === 'resolution' ? choice.resolution : USUAL_RESOLUTION
  const used = nearestResolution(
    wanted,
    qualities.map(({ resolution }) => resolution),
  )
  return { wanted, used }
}
