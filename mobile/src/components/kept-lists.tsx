import { countNew, useKeepList, useKeptLists } from '@shared/ui/kept-lists'
import { useKeptStore } from '@shared/ui/kept-store'
import { useVideoStore } from '@shared/ui/video-store'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Lines, Stack, Wrap } from '../ui/layout'
import { Alert, Heading, Status, Text } from '../ui/text'
import { useUnfolded } from '../ui/unfolded'
import { FailureMessage } from './failure-message'
import { closePanel } from './panel-parts'

type Row = ReturnType<typeof useKeptLists>['rows'][number]

/** Playlists and channels that the user keeps, with what is new in them. */
export function KeptLists() {
  const { rows, news, progress } = useKeptLists()
  const { looking, failure, problem, look, lookOn, stop } = useKeptStore()
  const [isOpen, setIsOpen] = useUnfolded()
  if (rows.length === 0) return null
  const goOn = () => void lookOn()
  return (
    <Stack gap={8}>
      <Heading>Lists you keep</Heading>
      {(looking || rows.length > 1) && (
        <Wrap>
          {looking ? (
            <Button onPress={stop}>Stop looking</Button>
          ) : (
            <Button onPress={() => void look()}>Look for new videos in all</Button>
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
        {(isOpen ? rows : news).map((row) => (
          <KeptRow key={row.list.id} row={row} />
        ))}
      </Lines>
      {rows.length > news.length && (
        <Wrap>
          <Button accessibilityState={{ expanded: isOpen }} onPress={() => setIsOpen(!isOpen)}>
            {isOpen ? 'Show only lists with news' : `Show all ${rows.length} lists`}
          </Button>
        </Wrap>
      )}
    </Stack>
  )
}

function KeptRow({ row }: { row: Row }) {
  const { list, name, facts, status, isProblem } = row
  const { looking, look, change } = useKeptStore()
  const showNew = useVideoStore((state) => state.showNew)
  return (
    <View style={{ paddingVertical: 12, gap: 10 }}>
      <View>
        <Text isBold numberOfLines={2}>
          {name}
        </Text>
        <Text tone="muted">{facts}</Text>
        {isProblem ? <Alert>{status}</Alert> : <Text tone="muted">{status}</Text>}
      </View>
      <Wrap>
        {list.found > 0 && (
          <Button
            isSmall
            variant="default"
            accessibilityLabel={`Show ${countNew(list.found)}: ${name}`}
            disabled={looking !== null}
            onPress={() => showNew(list)}
          >
            Show {countNew(list.found)}
          </Button>
        )}
        <Button
          isSmall
          accessibilityLabel={`Look for new videos: ${name}`}
          disabled={looking !== null}
          onPress={() => void look([list.id])}
        >
          {list.found > 0 ? 'Look again' : 'Look for new videos'}
        </Button>
        <Button isSmall accessibilityLabel={`Change: ${name}`} onPress={() => change(list)}>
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
      <Text size="small" tone="muted">
        {text}
      </Text>
      <Wrap>
        {skip ? (
          <Button isSmall onPress={() => void skip()}>
            Do not show these again
          </Button>
        ) : (
          !isKept && (
            <Button isSmall disabled={!canKeep} onPress={() => void keep()}>
              Keep this list
            </Button>
          )
        )}
      </Wrap>
      {problem && <Alert>{problem}</Alert>}
    </Stack>
  )
}
