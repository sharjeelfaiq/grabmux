import type { ListEntry } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import type { ListLink } from '@shared/list-link'
import { useChannelStore } from '@shared/ui/channel-store'
import { useSpaceProblem } from '@shared/ui/list-space'
import { listProblem, useListStore, useListTexts } from '@shared/ui/list-store'
import { useEffect, useState } from 'react'
import { FlatList, Image, Pressable, TextInput, View } from 'react-native'
import { askForNotifications } from '../store/notification-permission'
import { Button } from '../ui/button'
import { Choice, RadioChoices } from '../ui/choice'
import { RADIUS, useColours } from '../ui/colours'
import { Stack, Wrap } from '../ui/layout'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Alert, Status, Text } from '../ui/text'
import { FailureMessage } from './failure-message'
import { GeneralQuality } from './general-quality'
import { closePanel, CloseButton, Footer, Simple } from './panel-parts'

const ROW = 72

/** The videos of a playlist or a channel, to choose which of them go to the queue. */
export function ListPanel({ list }: { list: ListLink }) {
  const { name, open, close } = useChannelStore()
  const { facts, refusal } = useListStore()
  useEffect(() => {
    void open(list)
    return close
  }, [list, open, close])
  const title = facts?.title ?? name
  if (title) return <Videos title={title} />
  return (
    <Simple
      title={refusal?.status === 'failed' ? `Problem with this ${list.kind}` : WORD[list.kind]}
    >
      {refusal ? (
        <Refusal onTryAgain={() => void open(list)} />
      ) : (
        <Status tone="muted">Reading the {list.kind}...</Status>
      )}
    </Simple>
  )
}
const WORD = { playlist: 'Playlist', channel: 'Channel' }

/** Why the list is not shown. */
function Refusal({ onTryAgain }: { onTryAgain: () => void }) {
  const { refusal } = useListStore()
  if (refusal?.status !== 'failed') return <Alert>{refusal?.message}</Alert>
  return (
    <FailureMessage
      failure={refusal.failure}
      onUpdate={onTryAgain}
      onTryAgain={onTryAgain}
      onReadAgain={onTryAgain}
      onAnotherLink={closePanel}
    />
  )
}

function Videos({ title }: { title: string }) {
  const { empty } = useListTexts()
  const { entries, ticked, tick, isComplete, hasPlaylists } = useListStore()
  const openPlaylist = useChannelStore((store) => store.openPlaylist)
  return (
    <Sheet
      label={title}
      onClose={closePanel}
      footer={hasPlaylists ? undefined : <SaveButtons />}
      list={
        <FlatList
          data={entries}
          accessibilityLabel={hasPlaylists ? 'Playlists of the channel' : 'Videos of the list'}
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{ padding: 16 }}
          keyExtractor={(_entry, index) => `${index}`}
          extraData={ticked}
          initialNumToRender={12}
          ListHeaderComponent={<Head title={title} />}
          ListEmptyComponent={isComplete ? <Text>{empty}</Text> : undefined}
          renderItem={({ item, index }) => (
            <Row
              entry={item}
              place={index + 1}
              isTicked={ticked.has(item.id)}
              onTick={() => tick(item.id, !ticked.has(item.id))}
              onOpen={(link) => void openPlaylist(link)}
            />
          )}
        />
      }
    />
  )
}

/** Everything above the videos. */
function Head({ title }: { title: string }) {
  const { facts, progress, problem, order } = useListTexts()
  const list = useListStore()
  const { entries, isComplete, isNumbered, number, refusal, hasPlaylists } = list
  const { tab, choose } = useChannelStore()
  return (
    <Stack style={{ paddingBottom: 12 }}>
      <SheetTitle title={title}>
        <CloseButton />
      </SheetTitle>
      {facts !== '' && <Text tone="muted">{facts}</Text>}
      <ChannelParts />
      {refusal && <Refusal onTryAgain={() => void (tab && choose(tab))} />}
      {progress && !refusal && (
        <Status size="small" tone="muted">
          {progress}
        </Status>
      )}
      {problem && <Alert>{problem}</Alert>}
      {!refusal && !hasPlaylists && (!isComplete || entries.length > 0) && (
        <>
          <GeneralQuality {...list} />
          <Choice isMany isChosen={isNumbered} onChoose={() => number(!isNumbered)}>
            <Text style={{ flex: 1 }}>{order}</Text>
          </Choice>
          <Ticks />
        </>
      )}
    </Stack>
  )
}

/** Videos, Shorts and so on, for a channel. */
function ChannelParts() {
  const { tabs, tab, isInPlaylist, choose } = useChannelStore()
  if (isInPlaylist && tab) {
    return (
      <Wrap>
        <Button isSmall onPress={() => void choose(tab)}>
          Back to the playlists
        </Button>
      </Wrap>
    )
  }
  if (tabs.length < 2) return null
  return (
    <RadioChoices
      label="Parts of the channel"
      choices={tabs}
      chosen={tab}
      onChange={(tab) => void (tab && choose(tab))}
    />
  )
}

function SaveButtons() {
  const { count, canAdd, question } = useListTexts()
  const { asked, save, forgetAsked } = useListStore()
  const press = (start: boolean) =>
    void (start ? askForNotifications() : Promise.resolve()).then(() => save(start))
  if (asked && question) {
    return (
      <Footer note={<Alert>{question}</Alert>}>
        <Wrap>
          <Button onPress={forgetAsked}>Choose fewer</Button>
          <Button
            variant="default"
            style={{ flexGrow: 1 }}
            disabled={!canAdd}
            onPress={() => press(asked.start)}
          >
            {asked.start ? 'Yes, download' : 'Yes, add'} {count}
          </Button>
        </Wrap>
      </Footer>
    )
  }
  return (
    <Footer note={<FolderNote />}>
      <Wrap>
        <Button disabled={!canAdd} onPress={() => press(false)}>
          Add to queue
        </Button>
        <Button
          variant="default"
          style={{ flexGrow: 1 }}
          disabled={!canAdd}
          onPress={() => press(true)}
        >
          Download {count}
        </Button>
      </Wrap>
    </Footer>
  )
}

/** What the videos take up, and whether there is room for them. */
function FolderNote() {
  const { size, folder } = useListTexts()
  const { problem } = useSpaceProblem()
  return (
    <>
      <Text size="small" tone="muted">
        {folder} {size}
      </Text>
      {problem && <Alert>{problem}</Alert>}
    </>
  )
}

/** Ticks many videos with one press. */
function Ticks() {
  const colours = useColours()
  const { of, tickAll, tickFirst, tickPlaces } = useListStore()
  const [text, setText] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  const submit = () => setIsWrong(!tickPlaces(text))
  return (
    <Stack gap={8}>
      <Wrap>
        {of === 'channel' &&
          [10, 50].map((count) => (
            <Button key={count} isSmall onPress={() => tickFirst(count)}>
              Newest {count}
            </Button>
          ))}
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
  onOpen: (link: string) => void
}

function Row({ entry, place, isTicked, onTick, onOpen }: RowProps) {
  const colours = useColours()
  const { title, durationSeconds, thumbnailUrl, problem, playlist } = entry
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
  const picture = (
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
  )
  if (playlist) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => onOpen(playlist)}
        style={({ pressed }) => [
          line,
          { flexDirection: 'row', alignItems: 'center', gap: 12 },
          pressed && { backgroundColor: colours.muted },
        ]}
      >
        {picture}
        <Text style={{ flex: 1 }} numberOfLines={2}>
          {title}
        </Text>
      </Pressable>
    )
  }
  return (
    <Choice isMany isChosen={isTicked} onChoose={onTick} style={line}>
      {picture}
      <Text style={{ flex: 1 }} numberOfLines={2}>
        {place}. {title}
      </Text>
      {durationSeconds !== null && <Text tone="muted">{formatDuration(durationSeconds)}</Text>}
    </Choice>
  )
}
