import type { Choices } from '@shared/ui/video/choices'
import { useLiveChoices } from '@shared/ui/live/live'
import { Block, RowBox } from '@/ui/rows/block'
import { Button } from '@/ui/button'
import { NativeSelect } from '@/ui/native-select'

/** For a stream that is still running: when its recording ends. */
export function LiveChoices({ choices }: { choices: Choices }) {
  const { note, stops, busy, showVideos } = useLiveChoices(choices)
  return (
    <>
      <Block className="shrink-0">
        <RowBox className="py-1.5">
          <label className="flex items-center justify-between gap-4">
            <span className="font-semibold">{stops.label}</span>
            <NativeSelect value={stops.value} onChange={({ target }) => stops.choose(target.value)}>
              {stops.options.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </label>
        </RowBox>
      </Block>
      <p className="text-muted-foreground">{note}</p>
      {busy && <p role="status">{busy}</p>}
      {showVideos && (
        <Button className="justify-self-start" onClick={showVideos}>
          Show finished videos of this channel
        </Button>
      )}
    </>
  )
}
