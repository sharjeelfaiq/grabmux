import { containerSchema } from '@shared/quality'
import { useId } from 'react'
import { OptionRow } from '@/components/option-row'
import { useVideoStore } from '@/store/video-store'

/** The file type of the video, where the quality leaves a choice. */
export function FormatPicker() {
  const name = useId()
  const { quality, container, chooseContainer } = useVideoStore()
  return (
    <OptionRow name="Format">
      {quality.kind === 'compatible' && <p>Plays anywhere is always saved as MP4.</p>}
      {quality.kind === 'audio' && <p>Audio only keeps the format that YouTube uses.</p>}
      {(quality.kind === 'best' || quality.kind === 'resolution') && (
        <div className="flex flex-wrap items-center gap-x-6">
          {containerSchema.options.map((option) => (
            <label key={option} className="flex items-center gap-3">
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
          <p className="text-sm text-muted-foreground">
            Same picture and sound. If a player cannot open the file, choose Plays anywhere.
          </p>
        </div>
      )}
    </OptionRow>
  )
}
