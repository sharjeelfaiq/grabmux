import { usePlannedList, type PlannedRow } from '@shared/ui/live/planned-list'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Lines, Stack, Wrap } from '../../ui/layout'
import { Status, Text } from '../../ui/text'
import { AllowExactStart } from '../app/exact-start'

/** Streams and premieres that have not started yet. */
export function PlannedVideos() {
  const { rows, note } = usePlannedList()
  if (rows.length === 0)
    return (
      <Text tone="muted">
        Streams that have not started yet will be here. Paste the link of one, and Grabmux can wait
        for it.
      </Text>
    )
  return (
    <Stack gap={8}>
      {note && (
        <>
          <Text tone="muted">{note}</Text>
          <AllowExactStart />
        </>
      )}
      <Lines>
        {rows.map((row) => (
          <Row key={row.videoId} {...row} />
        ))}
      </Lines>
    </Stack>
  )
}

const Row = ({ title, state, next, open, remove, removeLabel }: PlannedRow) => (
  <View style={{ paddingVertical: 12, gap: 4 }}>
    <View>
      <Text isBold numberOfLines={2}>
        {title}
      </Text>
      <Status>{state}</Status>
      <Text tone="muted">{next}</Text>
    </View>
    <Wrap style={{ marginLeft: -8 }}>
      {open && (
        <Button variant="plain" accessibilityLabel={`Open: ${title}`} onPress={open}>
          Open
        </Button>
      )}
      <Button variant="plain" accessibilityLabel={`${removeLabel}: ${title}`} onPress={remove}>
        {removeLabel}
      </Button>
    </Wrap>
  </View>
)
