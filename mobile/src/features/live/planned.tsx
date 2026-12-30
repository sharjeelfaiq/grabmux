import { usePlannedList, type PlannedRow } from '@shared/ui/live/planned-list'
import { Notice, Stack } from '../../ui/layout'
import { Button } from '../../ui/button'
import { Entry } from '../../ui/rows/entry'
import { Status, Text } from '../../ui/text'
import { paste } from '../app/place-store'
import { AllowExactStart } from '../app/exact-start'

/** Streams and premieres that have not started yet. */
export function PlannedVideos() {
  const { rows, note } = usePlannedList()
  if (rows.length === 0)
    return (
      <Notice action={<Button onPress={() => void paste()}>Paste a link</Button>}>
        <Text>
          Streams that have not started yet will be here. Paste the link of one, and Grabmux can
          wait for it.
        </Text>
      </Notice>
    )
  return (
    <Stack gap={8}>
      {note && (
        <>
          <Text tone="muted">{note}</Text>
          <AllowExactStart />
        </>
      )}
      {rows.map((row) => (
        <Row key={row.videoId} {...row} />
      ))}
    </Stack>
  )
}

const Row = ({ title, state, next, open, remove, removeLabel }: PlannedRow) => (
  <Entry
    title={title}
    deeds={[open && { name: 'Open', run: open }, { name: removeLabel, run: remove }]}
  >
    <Status>{state}</Status>
    <Text tone="muted">{next}</Text>
  </Entry>
)
