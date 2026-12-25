import type { Video } from '@shared/api'
import {
  CONTAINER_CHOICES,
  MP3_LEVELS,
  soundChoices,
  withMp3Level,
  withSoundFormat,
} from '@shared/ui/settings-choices'
import type { Choices } from '@shared/ui/choices'
import { RadioChoices } from '../ui/choice'
import { Text } from '../ui/text'
import { OptionRow } from './option-row'

/** The file type of the video, where the quality leaves a choice. */
export function FormatPicker({ video, choices }: { video: Video; choices: Choices }) {
  const { quality, container, chooseContainer, chooseQuality } = choices
  const sound = soundChoices(video, quality)
  return (
    <OptionRow name="Format">
      {quality.kind === 'compatible' && <Text>Plays anywhere is always saved as MP4.</Text>}
      {quality.kind === 'audio' && (
        <>
          <RadioChoices
            label="Sound format"
            choices={sound.formats}
            chosen={sound.chosen}
            onChange={(format) => chooseQuality(withSoundFormat(format))}
          />
          <Text size="small" tone="muted">
            {sound.note}
          </Text>
          {sound.level && (
            <>
              <Text>MP3 quality</Text>
              <RadioChoices
                label="MP3 quality"
                choices={MP3_LEVELS}
                chosen={sound.level}
                onChange={(level) => chooseQuality(withMp3Level(level))}
              />
            </>
          )}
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
