import type { Video } from '@shared/api'
import { containerSchema } from '@shared/quality'
import { useVideoStore } from '@shared/ui/video-store'
import { RadioChoices } from '../ui/choice'
import { Text } from '../ui/text'
import { OptionRow } from './option-row'

export const CONTAINER_CHOICES = containerSchema.options.map((value) => ({
  value,
  label: value.toUpperCase(),
}))

const SOUND_CHOICES = [
  { value: 'original', label: 'Original' },
  { value: 'm4a', label: 'M4A' },
] as const

/** The file type of the video, where the quality leaves a choice. */
export function FormatPicker({ video }: { video: Video }) {
  const { quality, container, chooseContainer, chooseQuality } = useVideoStore()
  return (
    <OptionRow name="Format">
      {quality.kind === 'compatible' && <Text>Plays anywhere is always saved as MP4.</Text>}
      {quality.kind === 'audio' && !video.audioM4a && (
        <Text>This video has no M4A sound. Grabmux will save it in its original format.</Text>
      )}
      {quality.kind === 'audio' && video.audioM4a && (
        <>
          <RadioChoices
            label="Sound format"
            choices={SOUND_CHOICES}
            chosen={quality.format ?? 'original'}
            onChange={(format) =>
              chooseQuality(format === 'm4a' ? { kind: 'audio', format } : { kind: 'audio' })
            }
          />
          <Text size="small" tone="muted">
            Original is the best sound. If a player cannot open it, choose M4A.
          </Text>
        </>
      )}
      {(quality.kind === 'best' || quality.kind === 'resolution') && (
        <>
          <RadioChoices
            label="File type"
            choices={CONTAINER_CHOICES}
            chosen={container}
            onChange={chooseContainer}
          />
          <Text size="small" tone="muted">
            If a player cannot open it, choose Plays anywhere.
          </Text>
        </>
      )}
    </OptionRow>
  )
}
