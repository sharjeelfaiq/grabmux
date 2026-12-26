import { usePlannedList, type PlannedRow } from '@shared/ui/planned-list'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Lines, Stack, Wrap } from '../ui/layout'
import { Heading, Status, Text } from '../ui/text'
import { AllowExactStart } from './exact-start'

/** Streams and premieres that have not started yet. */
export function PlannedVideos() {
  const { rows, note } = usePlannedList()
  if (rows.length === 0) return null
  return (
    <Stack gap={8}>
      <Heading>Planned</Heading>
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
  <View style={{ paddingVertical: 12, gap: 10 }}>
    <View>
      <Text isBold numberOfLines={2}>
        {title}
      </Text>
      <Status>{state}</Status>
      <Text tone="muted">{next}</Text>
    </View>
    <Wrap>
      {open && (
        <Button isSmall accessibilityLabel={`Open: ${title}`} onPress={open}>
          Open
        </Button>
      )}
      <Button isSmall accessibilityLabel={`${removeLabel}: ${title}`} onPress={remove}>
        {removeLabel}
      </Button>
    </Wrap>
  </View>
)
