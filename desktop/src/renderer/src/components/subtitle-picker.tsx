import { useState } from 'react'
import type { Video } from '@shared/api'
import { trackName, type SubtitleTrack } from '@shared/subtitles'
import type { Choices } from '@shared/ui/choices'
import {
  AUTOMATIC_NOTE,
  FORMAT_NOTES,
  SUBTITLE_FORMATS,
  SUBTITLE_PLACES,
  TRANSLATION_NOTE,
  translationsFor,
} from '@shared/ui/subtitle-choices'
import { Button } from '@/components/ui/button'
import { RadioChoices } from '@/components/ui/radio-choices'
import { TextField } from '@/components/ui/text-field'
import { Tick } from '@/components/ui/tick'

interface SubtitlePickerProps {
  video: Video
  choices: Choices
}

/** The languages this video has, and where to put the chosen ones. */
export function SubtitlePicker({ video, choices }: SubtitlePickerProps) {
  const { quality, languages, embedSubtitles, subtitleFormat } = choices
  const [isOpen, setIsOpen] = useState(false)
  const [words, setWords] = useState('')
  const translations = translationsFor(video, { languages, isOpen, words })
  const isBeside = !embedSubtitles || quality.kind === 'audio'
  return (
    <>
      {languages.length > 0 && quality.kind !== 'audio' && (
        <RadioChoices
          label="Where to save the subtitles"
          choices={SUBTITLE_PLACES}
          chosen={embedSubtitles}
          onChange={choices.chooseEmbed}
        />
      )}
      {languages.length > 0 && isBeside && (
        <div className="grid gap-1">
          <RadioChoices
            label="Type of the files"
            choices={SUBTITLE_FORMATS}
            chosen={subtitleFormat}
            onChange={choices.chooseFormat}
          />
          <p className="text-sm text-muted-foreground">{FORMAT_NOTES[subtitleFormat]}</p>
        </div>
      )}
      {video.subtitles.some(({ isAutomatic }) => isAutomatic) && (
        <p className="text-sm text-muted-foreground">{AUTOMATIC_NOTE}</p>
      )}
      <Languages label="Languages" tracks={video.subtitles} choices={choices} />
      {video.translations &&
        (isOpen ? (
          <label className="grid gap-1">
            <span className="text-sm text-muted-foreground">{TRANSLATION_NOTE}</span>
            <TextField
              aria-label="Find a language"
              placeholder="Find a language"
              value={words}
              onChange={({ target }) => setWords(target.value)}
            />
          </label>
        ) : (
          <Button className="justify-self-start" onClick={() => setIsOpen(true)}>
            Show machine translations
          </Button>
        ))}
      {translations.length > 0 && (
        <Languages label="Machine translations" tracks={translations} choices={choices} />
      )}
      {isOpen && translations.length === 0 && <p role="status">No language matches.</p>}
    </>
  )
}

interface LanguagesProps {
  label: string
  tracks: SubtitleTrack[]
  choices: Choices
}

const Languages = ({ label, tracks, choices }: LanguagesProps) => (
  <ul aria-label={label} className="divide-y divide-border border-y border-border">
    {tracks.map((track) => (
      <li key={track.id}>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
          <Tick
            checked={choices.languages.includes(track.id)}
            onChange={(isWanted) => choices.chooseLanguage(track.id, isWanted)}
          />
          <span className="min-w-0 wrap-anywhere">{trackName(track)}</span>
        </label>
      </li>
    ))}
  </ul>
)
