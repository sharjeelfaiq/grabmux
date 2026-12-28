import { FOLLOWING_EMPTY, LOOK_FOR_NEW } from '@shared/ui/lists/follow-texts'
import { countNew, useKeepList, useKeptLists } from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Stack, Wrap } from '../../ui/layout'
import { Entry } from '../../ui/rows/entry'
import { Alert, Status, Text } from '../../ui/text'
import { paste } from '../app/place-store'
import { FailureMessage } from '../problems/failure-message'
import { closePanel } from '../video/panel-parts'

type Row = ReturnType<typeof useKeptLists>['rows'][number]

/** Playlists and channels that the user follows, with what is new in them. */
export function KeptLists() {
  const { rows, progress } = useKeptLists()
  const { looking, failure, problem, look, lookOn, stop } = useKeptStore()
  if (rows.length === 0) {
    return (
      <Stack>
        <Text tone="muted">{FOLLOWING_EMPTY}</Text>
        <Wrap>
          <Button onPress={() => void paste()}>Paste a link</Button>
        </Wrap>
      </Stack>
    )
  }
  const goOn = () => void lookOn()
  return (
    <Stack gap={8}>
      {(looking || rows.length > 1) && (
        <Wrap>
          {looking ? (
            <Button onPress={stop}>Stop looking</Button>
          ) : (
            <Button variant="default" onPress={() => void look()}>
              {LOOK_FOR_NEW} in all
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
      {rows.map((row) => (
        <KeptRow key={row.list.id} row={row} />
      ))}
    </Stack>
  )
}

function KeptRow({ row }: { row: Row }) {
  const { list, name, facts, status, isProblem, isLooking, following, pause: pauseName } = row
  const { looking, look, change, pause } = useKeptStore()
  const showNew = useVideoStore((state) => state.showNew)
  const news = countNew(list.found)
  return (
    <Entry
      title={name}
      deeds={[
        list.found > 0 && {
          name: `Show ${news}`,
          isOff: looking !== null,
          run: () => showNew(list),
        },
        { name: LOOK_FOR_NEW, isOff: looking !== null, run: () => void look([list.id]) },
        pauseName && {
          name: pauseName,
          run: () => void pause(list.id, !list.follow?.isPaused),
        },
        { name: 'Change', run: () => change(list) },
      ]}
    >
      <Text tone="muted">{facts}</Text>
      {isProblem ? <Alert>{status}</Alert> : <Text tone="muted">{status}</Text>}
      {following && !isLooking && <Text>{following}</Text>}
    </Entry>
  )
}

/** Offers to follow the list that is open, or leaves out the new videos that are shown. */
export function KeepList() {
  const { isOffered, isKept, canKeep, name, begin, text, skip } = useKeepList()
  if (!skip && !isOffered) return null
  return (
    <View>
      <Text size="small" tone="muted">
        {text}
      </Text>
      <Wrap style={{ marginLeft: -8 }}>
        {skip ? (
          <Button variant="plain" onPress={() => void skip()}>
            Do not show these again
          </Button>
        ) : (
          !isKept && (
            <Button variant="plain" disabled={!canKeep} onPress={begin}>
              {name}
            </Button>
          )
        )}
      </Wrap>
    </View>
  )
}
