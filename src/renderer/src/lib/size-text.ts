import type { Video } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { nearestResolution, type QualityChoice } from '@shared/quality'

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
    case 'audio':
      return (choice.format ? audioM4a : audio)?.estimatedBytes
  }
}
