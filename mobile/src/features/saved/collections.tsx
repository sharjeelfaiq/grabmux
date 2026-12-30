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
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Stack, Wrap } from '../../ui/layout'
import { LineButton } from '../../ui/rows/line-button'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Alert, Status, Text } from '../../ui/text'
import { PictureRow, TICK } from '../../ui/rows/picture-row'
import { TextField } from '../../ui/text-field'
import { Chips } from '../../ui/chips'
import { ROW_PICTURE, SavedPicture } from '../../ui/picture'
import { Rows } from '../../ui/rows/group'

/** How many videos are drawn at first, and with each press. */
const STEP = 30

/** The names of the collections above the saved videos, once there is one. */
export function CollectionLine() {
  const line = useCollectionLine()
  if (!line) return null
  return (
    <View style={{ flexDirection: 'row', gap: 8, paddingLeft: 20, paddingRight: 12 }}>
      <View style={{ flex: 1 }}>
        <Chips
          label={COLLECTIONS}
          choices={line.choices}
          chosen={line.chosen}
          onChange={line.choose}
        />
      </View>
      <Button
        variant="plain"
        accessibilityLabel="Edit collections"
        style={{ alignSelf: 'flex-start' }}
        onPress={line.edit}
      >
        Edit
      </Button>
    </View>
  )
}

/** The collections of one video, all collections, or one of them. */
export function CollectionPanel() {
  const shown = useCollectionStore((state) => state.shown)
  if (shown?.step === 'videos') return <OfVideos />
  if (shown?.step === 'one') return <One key={shown.id} id={shown.id} />
  return shown && <All />
}

function OfVideos() {
  const close = useCollectionStore((state) => state.closeCollections)
  const { rows, subject } = useCollectionList()
  return (
    <Sheet
      label={COLLECTIONS}
      onClose={close}
      footer={
        <Button variant="default" isLarge onPress={close}>
          Done
        </Button>
      }
    >
      <SheetTitle title={COLLECTIONS} onClose={close} />
      <Text isBold numberOfLines={2}>
        {subject}
      </Text>
      {rows.length > 0 && (
        <Rows accessibilityLabel={COLLECTIONS}>
          {rows.map(({ id, name, count, isChosen, toggle }) => (
            <Choice key={id} isMany isChosen={isChosen} label={name} onChoose={toggle}>
              <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
                <Text isBold style={{ flexGrow: 1, flexShrink: 1, flexBasis: 130 }}>
                  {name}
                </Text>
                <Text size="small" tone="muted">
                  {count}
                </Text>
              </View>
            </Choice>
          ))}
        </Rows>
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
      <Rows accessibilityLabel={COLLECTIONS}>
        {rows.map(({ id, name, count }) => (
          <LineButton key={id} name={name} value={count} onPress={() => showOne(id)} />
        ))}
      </Rows>
      <NewCollection action="Make" />
    </Sheet>
  )
}

function NewCollection({ action }: { action: string }) {
  const { name, nameLength, typeName, make, canMake, full, problem, isTaken } = useCollectionList()
  return (
    <>
      {make ? (
        <TextField
          label="Name of a new collection"
          value={name}
          maxLength={nameLength}
          onChangeText={typeName}
          onSubmitEditing={make}
          returnKeyType="done"
          problem={isTaken && problem}
          beside={
            <Button disabled={!canMake} onPress={make}>
              {action}
            </Button>
          }
        />
      ) : (
        <Text>{full}</Text>
      )}
      {problem && !isTaken && <Alert>{problem}</Alert>}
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
          <Button variant="default" isLarge disabled={!one.canSave} onPress={one.save}>
            Save choice
          </Button>
        </>
      }
    >
      <SheetTitle title={one.title} onBack={showCollections} onClose={close} />
      {!one.isFavourites && <Rename one={one} />}
      <TextField label="Search your saved videos" value={one.words} onChangeText={one.typeWords} />
      {videos.length === 0 && (
        <Status>{one.hasVideos ? 'No title has these words.' : 'Nothing is saved yet.'}</Status>
      )}
      <Rows accessibilityLabel="Saved videos">
        {videos.slice(0, count).map((item) => (
          <Choice
            key={item.id}
            isMany
            isChosen={chosen.has(item.id)}
            label={item.title}
            onChoose={() => one.toggle(item.id)}
          >
            <PictureRow
              beside={TICK}
              picture={<SavedPicture videoId={item.videoId} isSmall style={ROW_PICTURE} />}
            >
              <Text isBold numberOfLines={2} size="tile">
                {item.title}
              </Text>
              <Text size="small" tone="muted">
                {shortFacts(item)}
              </Text>
            </PictureRow>
          </Choice>
        ))}
      </Rows>
      {videos.length > count && <Button onPress={() => setCount(count + STEP)}>Show more</Button>}
    </Sheet>
  )
}

/** Its name and its place, and how to remove it. */
function Rename({ one }: { one: ReturnType<typeof useCollection> }) {
  const [isAsked, setIsAsked] = useState(false)
  return (
    <>
      <TextField
        label="Name"
        value={one.name}
        maxLength={one.nameLength}
        onChangeText={one.typeName}
      />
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
