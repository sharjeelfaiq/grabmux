import type { Video } from '@shared/api'
import {
  CONTAINER_CHOICES,
  MP3_LEVELS,
  soundChoices,
  withMp3Level,
  withSoundFormat,
} from '@shared/ui/settings-choices'
import { OptionRow } from '@/components/option-row'
import { RadioChoices } from '@/components/ui/radio-choices'
import type { Choices } from '@shared/ui/choices'

/** The file type of the video, where the quality leaves a choice. */
export function FormatPicker({ video, choices }: { video: Video; choices: Choices }) {
  const { quality, container, chooseContainer, chooseQuality } = choices
  const sound = soundChoices(video, quality)
  return (
    <OptionRow name="Format">
      {quality.kind === 'compatible' && <p>Plays anywhere is always saved as MP4.</p>}
      {quality.kind === 'audio' && (
        <div className="flex flex-wrap items-center gap-x-6">
          <RadioChoices
            label="Sound format"
            choices={sound.formats}
            chosen={sound.chosen}
            onChange={(format) => chooseQuality(withSoundFormat(format))}
          />
          <p className="text-sm text-muted-foreground">{sound.note}</p>
          {sound.level && (
            <div className="flex w-full flex-wrap items-center gap-x-6">
              <p>MP3 quality</p>
              <RadioChoices
                label="MP3 quality"
                choices={MP3_LEVELS}
                chosen={sound.level}
                onChange={(level) => chooseQuality(withMp3Level(level))}
              />
            </div>
          )}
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
