import {
  COLLECTIONS,
  COLLECTIONS_NOTE,
  REMOVE_COLLECTION_NOTE,
  useCollection,
  useCollectionLine,
  useCollectionList,
  useCollectionStore,
} from '@shared/ui/saved/collection-store'
import { shortFacts } from '@shared/ui/saved/history-list'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Stack, Wrap } from '../../ui/layout'
import { LineButton } from '../../ui/line-button'
import { Sheet, SheetTitle } from '../../ui/sheet'
import { Alert, Status, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { WordTabs } from '../../ui/word-tabs'
import { SavedPicture } from '../../ui/picture'

/** How many videos are drawn at first, and with each press. */
const STEP = 30

/** The names of the collections above the saved videos, once there is one. */
export function CollectionLine() {
  const line = useCollectionLine()
  if (!line) return null
  return (
    <WordTabs
      label={COLLECTIONS}
      choices={line.choices}
      chosen={line.chosen}
      onChange={line.choose}
      end={
        <Button
          variant="plain"
          accessibilityLabel="Edit collections"
          style={{ marginRight: 12 }}
          onPress={line.edit}
        >
          Edit
        </Button>
      }
    />
  )
}

/** The collections of one video, all collections, or one of them. */
export function CollectionPanel() {
  const shown = useCollectionStore((state) => state.shown)
  if (shown?.step === 'video') return <OfVideo item={shown.item} />
  if (shown?.step === 'one') return <One key={shown.id} id={shown.id} />
  return shown && <All />
}

function OfVideo({ item }: { item: SavedVideo }) {
  const close = useCollectionStore((state) => state.closeCollections)
  const { rows } = useCollectionList()
  return (
    <Sheet
      label={COLLECTIONS}
      onClose={close}
      footer={
        <Button variant="default" onPress={close}>
          Done
        </Button>
      }
    >
      <SheetTitle title={COLLECTIONS} onClose={close} />
      <Text isBold numberOfLines={2}>
        {item.title}
      </Text>
      {rows.length > 0 && (
        <View accessibilityLabel={COLLECTIONS}>
          {rows.map(({ id, name, count, isChosen, toggle }) => (
            <Choice key={id} isMany isChosen={isChosen} label={name} onChoose={toggle}>
              <Text isBold style={{ flex: 1 }}>
                {name}
              </Text>
              <Text size="small" tone="muted">
                {count}
              </Text>
            </Choice>
          ))}
        </View>
      )}
      <NewCollection action="Make and add" />
    </Sheet>
  )
}

function All() {
  const { closeCollections: close, showOne } = useCollectionStore()
  const { rows } = useCollectionList()
  return (
    <Sheet label={COLLECTIONS} onClose={close}>
      <SheetTitle title={COLLECTIONS} onClose={close} />
      <View accessibilityLabel={COLLECTIONS}>
        {rows.map(({ id, name, count }) => (
          <LineButton key={id} name={name} value={count} onPress={() => showOne(id)} />
        ))}
      </View>
      <NewCollection action="Make" />
    </Sheet>
  )
}

function NewCollection({ action }: { action: string }) {
  const { name, nameLength, typeName, make, canMake, full, problem } = useCollectionList()
  return (
    <>
      {make ? (
        <Stack gap={4}>
          <Text size="small" tone="muted">
            Name of a new collection
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextField
              accessibilityLabel="Name of a new collection"
              style={{ flex: 1 }}
              value={name}
              maxLength={nameLength}
              onChangeText={typeName}
              onSubmitEditing={make}
              returnKeyType="done"
            />
            <Button disabled={!canMake} onPress={make}>
              {action}
            </Button>
          </View>
        </Stack>
      ) : (
        <Text>{full}</Text>
      )}
      {problem && <Alert>{problem}</Alert>}
      <Text size="small" tone="muted">
        {COLLECTIONS_NOTE}
      </Text>
    </>
  )
}

function One({ id }: { id: number }) {
  const { closeCollections: close, showCollections } = useCollectionStore()
  const one = useCollection(id)
  const [count, setCount] = useState(STEP)
  const { videos, chosen } = one
  return (
    <Sheet
      label={one.title}
      onBack={showCollections}
      onClose={close}
      footer={
        <>
          {one.problem && <Alert>{one.problem}</Alert>}
          <Text size="small" tone="muted">
            {one.size}
          </Text>
          <Button variant="default" disabled={!one.canSave} onPress={one.save}>
            Save choice
          </Button>
        </>
      }
    >
      <SheetTitle title={one.title} onBack={showCollections} onClose={close} />
      {!one.isFavourites && <Rename one={one} />}
      <Stack gap={4}>
        <Text size="small" tone="muted">
          Search your saved videos
        </Text>
        <TextField
          accessibilityLabel="Search your saved videos"
          value={one.words}
          onChangeText={one.typeWords}
        />
      </Stack>
      {videos.length === 0 && (
        <Status>{one.hasVideos ? 'No title has these words.' : 'Nothing is saved yet.'}</Status>
      )}
      <View accessibilityLabel="Saved videos">
        {videos.slice(0, count).map((item) => (
          <Choice
            key={item.id}
            isMany
            isChosen={chosen.has(item.id)}
            label={item.title}
            onChoose={() => one.toggle(item.id)}
          >
            <View style={{ width: 80 }}>
              <SavedPicture videoId={item.videoId} />
            </View>
            <View style={{ flex: 1 }}>
              <Text isBold numberOfLines={2} style={{ fontSize: 15, lineHeight: 20 }}>
                {item.title}
              </Text>
              <Text size="small" tone="muted">
                {shortFacts(item)}
              </Text>
            </View>
          </Choice>
        ))}
      </View>
      {videos.length > count && <Button onPress={() => setCount(count + STEP)}>Show more</Button>}
    </Sheet>
  )
}

/** Its name and its place, and how to remove it. */
function Rename({ one }: { one: ReturnType<typeof useCollection> }) {
  const [isAsked, setIsAsked] = useState(false)
  return (
    <>
      <Stack gap={4}>
        <Text size="small" tone="muted">
          Name
        </Text>
        <TextField
          accessibilityLabel="Name"
          value={one.name}
          maxLength={one.nameLength}
          onChangeText={one.typeName}
        />
      </Stack>
      {isAsked ? (
        <Stack>
          <Alert>{REMOVE_COLLECTION_NOTE}</Alert>
          <Wrap>
            <Button onPress={one.remove}>Yes, remove collection</Button>
            <Button onPress={() => setIsAsked(false)}>Keep it</Button>
          </Wrap>
        </Stack>
      ) : (
        <Wrap>
          <Button disabled={!one.up} onPress={() => one.up?.()}>
            Move up
          </Button>
          <Button disabled={!one.down} onPress={() => one.down?.()}>
            Move down
          </Button>
          <Button onPress={() => setIsAsked(true)}>Remove collection</Button>
        </Wrap>
      )}
    </>
  )
}
