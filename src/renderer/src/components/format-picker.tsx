import { containerSchema } from '@shared/quality'
import { OptionRow } from '@/components/option-row'
import { RadioChoices } from '@/components/ui/radio-choices'
import { useVideoStore } from '@/store/video-store'

export const CONTAINER_CHOICES = containerSchema.options.map((value) => ({
  value,
  label: value.toUpperCase(),
}))

/** The file type of the video, where the quality leaves a choice. */
export function FormatPicker() {
  const { quality, container, chooseContainer } = useVideoStore()
  return (
    <OptionRow name="Format">
      {quality.kind === 'compatible' && <p>Plays anywhere is always saved as MP4.</p>}
      {quality.kind === 'audio' && <p>Audio only keeps the format that YouTube uses.</p>}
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
