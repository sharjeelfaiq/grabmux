import type { ListEntry } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { useChannelStore, type OpenedList } from '@shared/ui/lists/channel-store'
import { useKeepList } from '@shared/ui/lists/kept-lists'
import { useSpaceProblem } from '@shared/ui/lists/list-space'
import { useListStore } from '@shared/ui/lists/list-store'
import { hasPicture, listProblem, useListTexts, waitingTexts } from '@shared/ui/lists/list-texts'
import { useSavedMark } from '@shared/ui/saved/saved-before'
import { useEffect, useState } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import { askForNotifications } from '../app/notification-permission'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { RADIUS, useColours } from '../../ui/colours'
import { Stack, Wrap } from '../../ui/layout'
import { Released } from '../../ui/released'
import { Sheet, SHEET_PADDING, SheetTitle } from '../../ui/sheet'
import { SoftPicture } from '../../ui/soft-picture'
import { Alert, Status, Text } from '../../ui/text'
import { WordTabs } from '../../ui/word-tabs'
import { FailureMessage } from '../problems/failure-message'
import { FollowStep } from './follow-form'
import { KeepList } from './kept-lists'
import { ListChoices, ListStepPage, type ListStep } from './list-choices'
import { BackToResults, closePanel, Footer, Simple } from '../video/panel-parts'
import { useSavedPicture } from '../../ui/picture'

const ROW = 76

/** The videos of a playlist or a channel, to choose which of them go to the queue. */
export function ListPanel({ opened }: { opened: OpenedList }) {
  const { name, open, close } = useChannelStore()
  const list = useListStore()
  useEffect(() => {
    void open(opened)
    return close
  }, [opened, open, close])
  const known = list.facts?.title ?? name
  if (known) return <Videos title={known} />
  const { title, reading } = waitingTexts(opened, list)
  return (
    <Simple title={title} isWaiting={!list.refusal}>
      {list.refusal ? (
        <Refusal onTryAgain={() => void open(opened)} />
      ) : (
        <Status tone="muted">{reading}</Status>
      )}
    </Simple>
  )
}

/** Why the list is not shown. */
function Refusal({ onTryAgain }: { onTryAgain: () => void }) {
  const { refusal } = useListStore()
  if (refusal?.status !== 'failed') return <Alert>{refusal?.message}</Alert>
  return (
    <FailureMessage
      failure={refusal.failure}
      onTryAgain={onTryAgain}
      onReadAgain={onTryAgain}
      onAnotherLink={closePanel}
    />
  )
}

function Videos({ title }: { title: string }) {
  const { empty, videos } = useListTexts()
  const { ticked, tick, isComplete, hasPlaylists } = useListStore()
  const openPlaylist = useChannelStore((store) => store.openPlaylist)
  const [step, setStep] = useState<ListStep | null>(null)
  const { step: following } = useKeepList()
  if (following) return <FollowStep {...following} />
  if (step) return <ListStepPage step={step} onBack={() => setStep(null)} />
  return (
    <Sheet
      label={title}
      onClose={closePanel}
      footer={hasPlaylists ? undefined : <SaveButtons />}
      list={
        <FlatList
          data={videos}
          accessibilityLabel={hasPlaylists ? 'Playlists of the channel' : 'Videos of the list'}
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{ padding: SHEET_PADDING, paddingTop: 12 }}
          keyExtractor={(_entry, index) => `${index}`}
          extraData={ticked}
          initialNumToRender={12}
          ListHeaderComponent={<Head title={title} open={setStep} />}
          ListEmptyComponent={isComplete ? <Text>{empty}</Text> : undefined}
          renderItem={({ item: { entry, place } }) => (
            <Row
              entry={entry}
              place={place}
              isTicked={ticked.has(entry.id)}
              onTick={() => tick(entry.id, !ticked.has(entry.id))}
              onOpen={(link) => void openPlaylist(link)}
            />
          )}
        />
      }
    />
  )
}

/** Everything above the videos. */
function Head({ title, open }: { title: string; open: (step: ListStep) => void }) {
  const { facts, progress, problem } = useListTexts()
  const { entries, isComplete, refusal, hasPlaylists } = useListStore()
  const { tab, choose } = useChannelStore()
  return (
    <Stack style={{ paddingBottom: 12 }}>
      <SheetTitle title={title} onClose={closePanel} />
      {facts !== '' && <Text tone="muted">{facts}</Text>}
      <BackToResults />
      <ChannelParts />
      <KeepList />
      {refusal && <Refusal onTryAgain={() => void (tab && choose(tab))} />}
      {progress && !refusal && (
        <Status size="small" tone="muted">
          {progress}
        </Status>
      )}
      {problem && <Alert>{problem}</Alert>}
      {!refusal && !hasPlaylists && (!isComplete || entries.length > 0) && (
        <ListChoices open={open} />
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
        <Button onPress={() => void choose(tab)}>Back to the playlists</Button>
      </Wrap>
    )
  }
  if (tabs.length < 2) return null
  return (
    <View style={{ marginHorizontal: -SHEET_PADDING }}>
      <WordTabs
        role="radio"
        label="Parts of the channel"
        choices={tabs}
        chosen={tab}
        onChange={(tab) => void (tab && choose(tab))}
      />
    </View>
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
        <Button variant="default" isLarge disabled={!canAdd} onPress={() => press(asked.start)}>
          {asked.start ? 'Yes, download' : 'Yes, add'} {count}
        </Button>
        <Button variant="plain" onPress={forgetAsked}>
          Choose fewer
        </Button>
      </Footer>
    )
  }
  return (
    <Footer note={<FolderNote />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Button
          variant="default"
          isLarge
          style={{ flex: 1 }}
          disabled={!canAdd}
          onPress={() => press(true)}
        >
          Download {count}
        </Button>
        <Button
          variant="plain"
          accessibilityLabel="Later: Add to queue"
          disabled={!canAdd}
          onPress={() => press(false)}
        >
          Later
        </Button>
      </View>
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

interface RowProps {
  entry: ListEntry
  place: number
  isTicked: boolean
  onTick: () => void
  onOpen: (link: string) => void
}

function Row({ entry, place, isTicked, onTick, onOpen }: RowProps) {
  const colours = useColours()
  const { title, durationSeconds, thumbnailUrl, problem, list } = entry
  const mark = useSavedMark(entry.id)
  const kept = useSavedPicture(thumbnailUrl || problem ? null : entry.id)
  const address = thumbnailUrl ?? kept
  const line = { minHeight: ROW } as const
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
  const picture = hasPicture(entry.id) && (
    <View
      style={{
        width: 104,
        aspectRatio: 16 / 9,
        borderRadius: RADIUS.small,
        overflow: 'hidden',
        backgroundColor: colours.muted,
      }}
    >
      {address && <SoftPicture source={{ uri: address }} />}
    </View>
  )
  if (list) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => onOpen(list)}
        style={({ pressed }) => [
          line,
          { flexDirection: 'row', alignItems: 'center', gap: 12 },
          pressed && { backgroundColor: colours.muted },
        ]}
      >
        {({ pressed }) => (
          <>
            <Released isPressed={pressed} colour={colours.muted} />
            {picture}
            <Text style={{ flex: 1 }} numberOfLines={2}>
              {title}
            </Text>
          </>
        )}
      </Pressable>
    )
  }
  return (
    <Choice isMany isChosen={isTicked} onChoose={onTick} style={line}>
      {picture}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={mark ? 1 : 2}>
          {place}. {title}
        </Text>
        {mark && (
          <Text size="small" tone="muted" numberOfLines={2}>
            {mark}
          </Text>
        )}
      </View>
      {durationSeconds !== null && <Text tone="muted">{formatDuration(durationSeconds)}</Text>}
    </Choice>
  )
}
