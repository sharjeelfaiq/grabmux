import type { SubtitleTrack } from '@shared/subtitles'
import { useId } from 'react'
import { useVideoStore } from '@/store/video-store'

/** The languages this video has, and where to put the chosen ones. */
export function SubtitlePicker({ tracks }: { tracks: SubtitleTrack[] }) {
  const name = useId()
  const { quality, languages, embedSubtitles, chooseLanguage, chooseEmbed } = useVideoStore()
  if (tracks.length === 0) {
    return <p className="text-muted-foreground">This video has no subtitles.</p>
  }
  const isSoundOnly = quality.kind === 'audio'
  const places = [
    { embed: false, label: 'As SRT files beside the video' },
    { embed: true, label: 'Inside the video file' },
  ]
  return (
    <fieldset>
      <legend className="pb-2 font-semibold">Subtitles</legend>
      <div className="rounded-md border border-border bg-card">
        <ul className="grid max-h-44 grid-cols-2 gap-x-4 overflow-auto px-4 py-2 md:grid-cols-3">
          {tracks.map(({ id, name, isAutomatic }) => (
            <li key={id}>
              <label className="flex items-center gap-3 py-1">
                <input
                  type="checkbox"
                  checked={languages.includes(id)}
                  onChange={({ target }) => chooseLanguage(id, target.checked)}
                  className="size-4.5 shrink-0 accent-primary"
                />
                <span className="min-w-0 wrap-anywhere">
                  {name}
                  {isAutomatic && (
                    <span className="text-sm text-muted-foreground"> (automatic)</span>
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
        {languages.length > 0 && !isSoundOnly && (
          <div
            role="radiogroup"
            aria-label="Where to save the subtitles"
            className="flex flex-wrap gap-x-6 border-t border-border px-4 py-2"
          >
            {places.map(({ embed, label }) => (
              <label key={label} className="flex items-center gap-3 py-1">
                <input
                  type="radio"
                  name={name}
                  checked={embedSubtitles === embed}
                  onChange={() => chooseEmbed(embed)}
                  className="size-4.5 accent-primary"
                />
                {label}
              </label>
            ))}
          </div>
        )}
      </div>
      {tracks.some(({ isAutomatic }) => isAutomatic) && (
        <p className="mt-2 text-muted-foreground">
          YouTube makes automatic captions by speech recognition, so they can have mistakes.
        </p>
      )}
    </fieldset>
  )
}
