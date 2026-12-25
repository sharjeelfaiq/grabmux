import type { SubtitleTrack } from '@shared/subtitles'
import { useState } from 'react'
import { OptionRow } from '@/components/option-row'
import { RadioChoices } from '@/components/ui/radio-choices'
import type { Choices } from '@shared/ui/choices'

interface SubtitlePickerProps {
  tracks: SubtitleTrack[]
  choices: Choices
}

/** The languages this video has, and where to put the chosen ones. Closed at first. */
export function SubtitlePicker({ tracks, choices }: SubtitlePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const { quality, languages, embedSubtitles, chooseLanguage, chooseEmbed } = choices
  if (tracks.length === 0) {
    return (
      <OptionRow name="Subtitles">
        <p className="text-muted-foreground">This video has no subtitles.</p>
      </OptionRow>
    )
  }
  const chosen = tracks.filter(({ id }) => languages.includes(id)).map(nameOf)
  const isSoundOnly = quality.kind === 'audio'
  return (
    <OptionRow name="Subtitles">
      <div className="flex items-baseline gap-x-6">
        <p className="min-w-0 truncate">{chosen.length > 0 ? chosen.join(', ') : 'None'}</p>
        <button
          type="button"
          aria-expanded={isOpen}
          className="shrink-0 underline hover:text-muted-foreground"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? 'Close the list' : 'Choose subtitles'}
        </button>
      </div>
      {isOpen && (
        <>
          <ul className="mt-2 grid max-h-44 grid-cols-2 gap-x-4 overflow-auto border-t border-border pt-2 md:grid-cols-3">
            {tracks.map((track) => (
              <li key={track.id}>
                <label className="flex items-center gap-3 py-1">
                  <input
                    type="checkbox"
                    checked={languages.includes(track.id)}
                    onChange={({ target }) => chooseLanguage(track.id, target.checked)}
                    className="size-4.5 shrink-0 accent-mark"
                  />
                  <span className="min-w-0 wrap-anywhere">{nameOf(track)}</span>
                </label>
              </li>
            ))}
          </ul>
          {languages.length > 0 && !isSoundOnly && (
            <div className="mt-2 border-t border-border pt-2">
              <RadioChoices
                label="Where to save the subtitles"
                choices={[
                  { value: false, label: 'As SRT files beside the video' },
                  { value: true, label: 'Inside the video file' },
                ]}
                chosen={embedSubtitles}
                onChange={chooseEmbed}
              />
            </div>
          )}
          {tracks.some(({ isAutomatic }) => isAutomatic) && (
            <p className="mt-2 text-sm text-muted-foreground">
              YouTube makes automatic captions by speech recognition, so they can have mistakes.
            </p>
          )}
        </>
      )}
    </OptionRow>
  )
}

const nameOf = ({ name, isAutomatic }: SubtitleTrack) =>
  isAutomatic ? `${name} (automatic)` : name
