import type { Video } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { wantedSounds } from '@shared/facts/video/sound-languages'
import { nearestResolution, type QualityChoice } from '@shared/facts/video/quality'
import { bytesOfMade, madeSoundOf } from '@shared/facts/files/sound-format'
import { ownSound } from '@shared/ui/settings/settings-choices'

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
    case 'files':
    case 'photo':
      return null
    case 'compatible':
      return compatible?.estimatedBytes
    case 'audio': {
      const own = ownSound(video, choice)
      if (own) return own.estimatedBytes
      const made = madeSoundOf(choice)
      if (made) return bytesOfMade(made, video.isLive ? 3600 : video.durationSeconds)
      return (choice.format ? audioM4a : audio)?.estimatedBytes
    }
  }
}

/** What more languages of the sound add to a file with a picture. */
export function extraSoundBytes(video: Video, choice: QualityChoice, sounds: string[]): number {
  if (choice.kind === 'audio') return 0
  const [, ...others] = wantedSounds(video.sounds ?? [], sounds).found
  return others.reduce((sum, { estimatedBytes }) => sum + (estimatedBytes ?? 0), 0)
}
