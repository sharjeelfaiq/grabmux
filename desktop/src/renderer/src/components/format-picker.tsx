import type { Video } from '@shared/api'
import { containerSchema } from '@shared/quality'
import { OptionRow } from '@/components/option-row'
import { RadioChoices } from '@/components/ui/radio-choices'
import { useVideoStore } from '@shared/ui/video-store'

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
      {quality.kind === 'compatible' && <p>Plays anywhere is always saved as MP4.</p>}
      {quality.kind === 'audio' && !video.audioM4a && (
        <p>This video has no M4A sound. Grabmux will save it in its original format.</p>
      )}
      {quality.kind === 'audio' && video.audioM4a && (
        <div className="flex flex-wrap items-center gap-x-6">
          <RadioChoices
            label="Sound format"
            choices={SOUND_CHOICES}
            chosen={quality.format ?? 'original'}
            onChange={(format) =>
              chooseQuality(format === 'm4a' ? { kind: 'audio', format } : { kind: 'audio' })
            }
          />
          <p className="text-sm text-muted-foreground">
            Original is the best sound. If a player cannot open it, choose M4A.
          </p>
        </div>
      )}
      {(quality.kind === 'best' || quality.kind === 'resolution') && (
        <div className="flex flex-wrap items-center gap-x-6">
          <RadioChoices
            label="File type"
            choices={CONTAINER_CHOICES}
            chosen={container}
            onChange={chooseContainer}
          />
          <p className="text-sm text-muted-foreground">
            If a player cannot open it, choose Plays anywhere.
          </p>
        </div>
      )}
    </OptionRow>
  )
}
