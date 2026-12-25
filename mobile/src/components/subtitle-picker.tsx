import { trackName, type SubtitleTrack } from '@shared/subtitles'
import type { Choices } from '@shared/ui/choices'
import { Choice, RadioChoices } from '../ui/choice'
import { Lines } from '../ui/layout'
import { Text } from '../ui/text'

interface SubtitlePickerProps {
  tracks: SubtitleTrack[]
  choices: Choices
}

const PLACES = [
  { value: false, label: 'SRT files beside it' },
  { value: true, label: 'Inside the video' },
]

/** The languages this video has, and where to put the chosen ones. */
export function SubtitlePicker({ tracks, choices }: SubtitlePickerProps) {
  const { quality, languages, embedSubtitles, chooseLanguage, chooseEmbed } = choices
  return (
    <>
      {languages.length > 0 && quality.kind !== 'audio' && (
        <RadioChoices
          label="Where to save the subtitles"
          choices={PLACES}
          chosen={embedSubtitles}
          onChange={chooseEmbed}
        />
      )}
      {tracks.some(({ isAutomatic }) => isAutomatic) && (
        <Text size="small" tone="muted">
          Automatic captions are made by speech recognition, so they can have mistakes.
        </Text>
      )}
      <Lines accessibilityLabel="Languages">
        {tracks.map((track) => (
          <Choice
            key={track.id}
            isMany
            isChosen={languages.includes(track.id)}
            onChoose={() => chooseLanguage(track.id, !languages.includes(track.id))}
          >
            <Text style={{ flex: 1 }}>{trackName(track)}</Text>
          </Choice>
        ))}
      </Lines>
    </>
  )
}
