import { containerSchema } from '@shared/quality'
import { useId } from 'react'
import { useVideoStore } from '@/store/video-store'

/** The file type of the video, where the quality leaves a choice. */
export function FormatPicker() {
  const name = useId()
  const { quality, container, chooseContainer } = useVideoStore()
  return (
    <fieldset>
      <legend className="pb-2 font-semibold">Format</legend>
      {quality.kind === 'compatible' && <p>Plays anywhere is always saved as MP4.</p>}
      {quality.kind === 'audio' && <p>Audio only keeps the format that YouTube uses.</p>}
      {(quality.kind === 'best' || quality.kind === 'resolution') && (
        <>
          <div className="flex flex-wrap gap-x-6 rounded-md border border-border bg-card px-4 py-2">
            {containerSchema.options.map((option) => (
              <label key={option} className="flex items-center gap-3 py-1">
                <input
                  type="radio"
                  name={name}
                  checked={container === option}
                  onChange={() => chooseContainer(option)}
                  className="size-4.5 accent-primary"
                />
                {option.toUpperCase()}
              </label>
            ))}
          </div>
          <p className="mt-2 text-muted-foreground">
            The picture and sound are the same in both. If a player cannot open the file, choose
            Plays anywhere.
          </p>
        </>
      )}
    </fieldset>
  )
}
