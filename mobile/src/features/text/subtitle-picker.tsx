import type { Video } from '@shared/api'
import { trackName, type SubtitleTrack } from '@shared/facts/text/subtitles'
import type { Choices } from '@shared/ui/video/choices'
import {
  areFiles,
  AUTOMATIC_NOTE,
  FORMAT_NOTES,
  SUBTITLE_FORMATS,
  SUBTITLE_PLACES,
  TRANSLATION_NOTE,
  translationsFor,
} from '@shared/ui/text/subtitle-choices'
import { useState } from 'react'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Connected } from '../../ui/connected'
import { Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { useUnfolded } from '../../ui/unfolded'
import { Rows } from '../../ui/rows/group'

interface SubtitlePickerProps {
  video: Video
  choices: Choices
}

/** The languages this video has, and where to put the chosen ones. */
export function SubtitlePicker({ video, choices }: SubtitlePickerProps) {
  const [isOpen, setIsOpen] = useUnfolded()
  const [words, setWords] = useState('')
  const { languages } = choices
  const translations = translationsFor(video, { languages, isOpen, words })
  const note = (text: string) => (
    <Text size="small" tone="muted">
      {text}
    </Text>
  )
  return (
    <>
      {languages.length > 0 && <Place choices={choices} />}
      {video.subtitles.some(({ isAutomatic }) => isAutomatic) && note(AUTOMATIC_NOTE)}
      <Languages label="Languages" tracks={video.subtitles} choices={choices} />
      {video.translations && !isOpen && (
        <Button onPress={() => setIsOpen(true)}>Show machine translations</Button>
      )}
      {isOpen && note(TRANSLATION_NOTE)}
      {isOpen && (
        <TextField
          accessibilityLabel="Find a language"
          placeholder="Find a language"
          value={words}
          onChangeText={setWords}
        />
      )}
      {translations.length > 0 && (
        <Languages label="Machine translations" tracks={translations} choices={choices} />
      )}
      {isOpen && translations.length === 0 && <Text>No language matches.</Text>}
    </>
  )
}

function Place({ choices }: Pick<SubtitlePickerProps, 'choices'>) {
  const { quality, embedSubtitles, subtitleFormat, chooseEmbed, chooseFormat } = choices
  const isAsked = quality.kind !== 'audio' && !choices.isWithoutVideo
  return (
    <>
      {isAsked && (
        <Connected
          label="Where to save the subtitles"
          choices={SUBTITLE_PLACES}
          chosen={embedSubtitles}
          onChange={chooseEmbed}
        />
      )}
      {areFiles(choices) && (
        <>
          <Connected
            label="Type of the files"
            choices={SUBTITLE_FORMATS}
            chosen={subtitleFormat}
            onChange={chooseFormat}
          />
          <Text size="small" tone="muted">
            {FORMAT_NOTES[subtitleFormat]}
          </Text>
        </>
      )}
    </>
  )
}

interface LanguagesProps {
  label: string
  tracks: SubtitleTrack[]
  choices: Choices
}

const Languages = ({ label, tracks, choices }: LanguagesProps) => (
  <Rows accessibilityLabel={label}>
    {tracks.map((track) => {
      const isChosen = choices.languages.includes(track.id)
      return (
        <Choice
          key={track.id}
          isMany
          isChosen={isChosen}
          onChoose={() => choices.chooseLanguage(track.id, !isChosen)}
        >
          <Text style={{ flex: 1 }}>{trackName(track)}</Text>
        </Choice>
      )
    })}
  </Rows>
)
