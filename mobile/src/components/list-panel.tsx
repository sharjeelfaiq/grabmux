import type { ListEntry } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import type { ListLink } from '@shared/list-link'
import { useSpaceProblem } from '@shared/ui/list-space'
import { listProblem, useListStore, useListTexts } from '@shared/ui/list-store'
import { useEffect, useState } from 'react'
import { FlatList, Image, TextInput, View } from 'react-native'
import { askForNotifications } from '../store/notification-permission'
import { Button } from '../ui/button'
import { Choice } from '../ui/choice'
import { RADIUS, useColours } from '../ui/colours'
import { Stack, Wrap } from '../ui/layout'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Alert, Status, Text } from '../ui/text'
import { FailureMessage } from './failure-message'
import { GeneralQuality } from './general-quality'
import { closePanel, CloseButton, Footer, Simple } from './panel-parts'

const ROW = 72

/** The videos of a playlist, to choose which of them go to the queue. */
export function ListPanel({ list }: { list: ListLink }) {
  const { facts, refusal, open, close } = useListStore()
  useEffect(() => {
    void open(list.url)
    return close
  }, [list.url, open, close])
  if (facts) return <Videos title={facts.title} />
  if (refusal?.status === 'failed') {
    const again = () => void open(list.url)
    return (
      <Simple title="Problem with this playlist">
        <FailureMessage
          failure={refusal.failure}
          onUpdate={again}
          onTryAgain={again}
          onReadAgain={again}
          onAnotherLink={closePanel}
        />
      </Simple>
    )
  }
  return (
    <Simple title="Playlist">
      {refusal ? (
        <Alert>{refusal.message}</Alert>
      ) : (
        <Status tone="muted">Reading the playlist...</Status>
      )}
    </Simple>
  )
}

function Videos({ title }: { title: string }) {
  const { count, canAdd } = useListTexts()
  const { entries, ticked, tick, isComplete, save } = useListStore()
  return (
    <Sheet
      label={title}
      onClose={closePanel}
      footer={
        <Footer note={<FolderNote />}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button disabled={!canAdd} onPress={() => void save(false)}>
              Add to queue
            </Button>
            <Button
              variant="default"
              style={{ flexGrow: 1 }}
              disabled={!canAdd}
              onPress={() => void askForNotifications().then(() => save(true))}
            >
              Download {count}
            </Button>
          </View>
        </Footer>
      }
      list={
        <FlatList
          data={entries}
          accessibilityLabel="Videos of the playlist"
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{ padding: 16 }}
          keyExtractor={(_entry, index) => `${index}`}
          extraData={ticked}
          initialNumToRender={12}
          ListHeaderComponent={<Head title={title} />}
          ListEmptyComponent={isComplete ? <Text>This playlist has no videos.</Text> : undefined}
          renderItem={({ item, index }) => (
            <Row
              entry={item}
              place={index + 1}
              isTicked={ticked.has(item.id)}
              onTick={() => tick(item.id, !ticked.has(item.id))}
            />
          )}
        />
      }
    />
  )
}

/** Everything above the videos. */
function Head({ title }: { title: string }) {
  const { facts, progress, problem } = useListTexts()
  const list = useListStore()
  const { entries, isComplete, isNumbered, number } = list
  return (
    <Stack style={{ paddingBottom: 12 }}>
      <SheetTitle title={title}>
        <CloseButton />
      </SheetTitle>
      <Text tone="muted">{facts}</Text>
      {progress && (
        <Status size="small" tone="muted">
          {progress}
        </Status>
      )}
      {problem && <Alert>{problem}</Alert>}
      {(!isComplete || entries.length > 0) && (
        <>
          <GeneralQuality {...list} />
          <Choice isMany isChosen={isNumbered} onChoose={() => number(!isNumbered)}>
            <Text style={{ flex: 1 }}>Number the files in the order of the playlist</Text>
          </Choice>
          <Ticks />
        </>
      )}
    </Stack>
  )
}

/** What the videos take up, and whether there is room for them. */
function FolderNote() {
  const { size } = useListTexts()
  const { problem } = useSpaceProblem()
  return (
    <>
      <Text size="small" tone="muted">
        The files get a folder with the name of the playlist. {size}
      </Text>
      {problem && <Alert>{problem}</Alert>}
    </>
  )
}

/** Ticks many videos with one press. */
function Ticks() {
  const colours = useColours()
  const { tickAll, tickPlaces } = useListStore()
  const [text, setText] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  const submit = () => setIsWrong(!tickPlaces(text))
  return (
    <Stack gap={8}>
      <Wrap>
        <Button isSmall onPress={() => tickAll(true)}>
          All
        </Button>
        <Button isSmall onPress={() => tickAll(false)}>
          None
        </Button>
        <TextInput
          accessibilityLabel="Only these numbers"
          placeholder="5 to 20"
          placeholderTextColor={colours['muted-foreground']}
          value={text}
          onChangeText={(typed) => {
            setText(typed)
            setIsWrong(false)
          }}
          onSubmitEditing={submit}
          style={{
            flex: 1,
            minWidth: 90,
            minHeight: 48,
            paddingHorizontal: 12,
            borderWidth: 1,
            borderRadius: RADIUS.medium,
            borderColor: colours.input,
            color: colours.foreground,
            fontFamily: 'Figtree-Regular',
            fontSize: 16,
          }}
        />
        <Button isSmall disabled={text.trim() === ''} onPress={submit}>
          Only these
        </Button>
      </Wrap>
      {isWrong && <Alert>Write the numbers like 5 to 20, or 1, 4, 9.</Alert>}
    </Stack>
  )
}

interface RowProps {
  entry: ListEntry
  place: number
  isTicked: boolean
  onTick: () => void
}

function Row({ entry, place, isTicked, onTick }: RowProps) {
  const colours = useColours()
  const { title, durationSeconds, thumbnailUrl, problem } = entry
  const line = { minHeight: ROW, borderTopWidth: 1, borderTopColor: colours.border } as const
  if (problem) {
    return (
      <View style={[line, { justifyContent: 'center', paddingLeft: 36, paddingVertical: 8 }]}>
        <Text tone="muted" numberOfLines={2}>
          {place}. {title ?? 'Video without a name'}
        </Text>
        <Text size="small" tone="muted">
          {listProblem(problem)}
        </Text>
      </View>
    )
  }
  return (
    <Choice isMany isChosen={isTicked} onChoose={onTick} style={line}>
      <View
        style={{
          width: 80,
          aspectRatio: 16 / 9,
          borderRadius: RADIUS.small,
          overflow: 'hidden',
          backgroundColor: colours.muted,
        }}
      >
        {thumbnailUrl && (
          <Image source={{ uri: thumbnailUrl }} style={{ width: '100%', height: '100%' }} />
        )}
      </View>
      <Text style={{ flex: 1 }} numberOfLines={2}>
        {place}. {title}
      </Text>
      {durationSeconds !== null && <Text tone="muted">{formatDuration(durationSeconds)}</Text>}
    </Choice>
  )
}
