import type { Choices } from '@shared/ui/video/choices'
import { useLiveChoices } from '@shared/ui/live/live'
import { Button } from '../../ui/button'
import { Select } from '../../ui/select'
import { Status, Text } from '../../ui/text'

/** For a stream that is still running: when its recording ends. */
export function LiveChoices({ choices }: { choices: Choices }) {
  const { note, stops, busy, showVideos } = useLiveChoices(choices)
  return (
    <>
      <Text isBold>{stops.label}</Text>
      <Select {...stops} onChange={stops.choose} />
      <Text tone="muted">{note}</Text>
      {busy && <Status>{busy}</Status>}
      {showVideos && <Button onPress={showVideos}>Show finished videos of this channel</Button>}
    </>
  )
}
