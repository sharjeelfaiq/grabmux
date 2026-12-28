import { countNew, useKeepList, useKeptLists } from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Lines, Stack, Wrap } from '../../ui/layout'
import { Alert, Status, Text } from '../../ui/text'
import { FailureMessage } from '../problems/failure-message'
import { closePanel } from '../video/panel-parts'

type Row = ReturnType<typeof useKeptLists>['rows'][number]

/** Playlists and channels that the user keeps, with what is new in them. */
export function KeptLists() {
  const { rows, progress } = useKeptLists()
  const { looking, failure, problem, look, lookOn, stop } = useKeptStore()
  if (rows.length === 0) return <Text tone="muted">You keep no list any more.</Text>
  const goOn = () => void lookOn()
  return (
    <Stack gap={8}>
      {(looking || rows.length > 1) && (
        <Wrap>
          {looking ? (
            <Button onPress={stop}>Stop looking</Button>
          ) : (
            <Button variant="default" onPress={() => void look()}>
              Look for new videos in all
            </Button>
          )}
          {progress && <Status tone="muted">{progress}</Status>}
        </Wrap>
      )}
      {failure && (
        <FailureMessage
          failure={failure}
          onTryAgain={goOn}
          onReadAgain={goOn}
          onAnotherLink={closePanel}
        />
      )}
      {problem && <Alert>{problem}</Alert>}
      <Lines>
        {rows.map((row) => (
          <KeptRow key={row.list.id} row={row} />
        ))}
      </Lines>
    </Stack>
  )
}

function KeptRow({ row }: { row: Row }) {
  const { list, name, facts, status, isProblem, isLooking, following, pause: pauseName } = row
  const { looking, look, change, pause } = useKeptStore()
  const showNew = useVideoStore((state) => state.showNew)
  return (
    <View style={{ paddingVertical: 12, gap: 4 }}>
      <View>
        <Text isBold numberOfLines={2}>
          {name}
        </Text>
        <Text tone="muted">{facts}</Text>
        {isProblem ? <Alert>{status}</Alert> : <Text tone="muted">{status}</Text>}
        {following && !isLooking && <Text>{following}</Text>}
      </View>
      <Wrap style={{ marginLeft: -8 }}>
        {list.found > 0 && (
          <Button
            variant="plain"
            accessibilityLabel={`Show ${countNew(list.found)}: ${name}`}
            disabled={looking !== null}
            onPress={() => showNew(list)}
          >
            Show {countNew(list.found)}
          </Button>
        )}
        <Button
          variant="plain"
          accessibilityLabel={`${row.look}: ${name}`}
          disabled={looking !== null}
          onPress={() => void look([list.id])}
        >
          {row.look}
        </Button>
        {pauseName && (
          <Button
            variant="plain"
            accessibilityLabel={`${pauseName}: ${name}`}
            onPress={() => void pause(list.id, !list.follow?.isPaused)}
          >
            {pauseName}
          </Button>
        )}
        <Button variant="plain" accessibilityLabel={`Change: ${name}`} onPress={() => change(list)}>
          Change
        </Button>
      </Wrap>
    </View>
  )
}

/** Keeps the list that is open, or leaves out the new videos that are shown. */
export function KeepList() {
  const { isOffered, isKept, canKeep, keep, problem, text, skip } = useKeepList()
  if (!skip && !isOffered) return null
  return (
    <Stack gap={8}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: -8 }}>
        <Text size="small" tone="muted" style={{ flex: 1 }}>
          {text}
        </Text>
        {skip ? (
          <Button variant="plain" onPress={() => void skip()}>
            Do not show these again
          </Button>
        ) : (
          !isKept && (
            <Button variant="plain" disabled={!canKeep} onPress={() => void keep()}>
              Keep this list
            </Button>
          )
        )}
      </View>
      {problem && <Alert>{problem}</Alert>}
    </Stack>
  )
}
