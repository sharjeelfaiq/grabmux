import { trackName, type SubtitleTrack } from '@shared/subtitles'
import type { Choices } from '@shared/ui/choices'
import { RadioChoices } from '@/components/ui/radio-choices'
import { Tick } from '@/components/ui/tick'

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
        <p className="text-sm text-muted-foreground">
          Automatic captions are made by speech recognition, so they can have mistakes.
        </p>
      )}
      <ul aria-label="Languages" className="divide-y divide-border border-y border-border">
        {tracks.map((track) => (
          <li key={track.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
              <Tick
                checked={languages.includes(track.id)}
                onChange={(isWanted) => chooseLanguage(track.id, isWanted)}
              />
              <span className="min-w-0 wrap-anywhere">{trackName(track)}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  )
}
