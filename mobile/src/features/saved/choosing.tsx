import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import {
  CHOOSE_ALL,
  useChoice,
  useChoiceStore,
  useIsChoosing,
  useIsChosen,
} from '@shared/ui/saved/choice-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { PictureMark } from '../../ui/choice'
import { useColours } from '../../ui/colours'
import { DarkButton, DarkLine } from '../../ui/above/dark-line'
import { MenuButton, MenuGroup, MoreMenu } from '../../ui/above/more-menu'
import { FILL } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'
import { useRoom, useWindowShape } from '../../ui/room'
import { Alert, Text } from '../../ui/text'
import { GOOGLE_DRIVE, share, toDrive, useHasDrive } from './share'

interface ChoosableProps {
  /** Its key in the list. */
  id: string
  title: string
  /** What a press does while nobody chooses, for a screen reader. Null if there is nothing to say. */
  label: string | null
  /** Nothing for a video without a file. */
  open: (() => void) | null
  /** Where several can be chosen. */
  onHold?: ((id: string) => void) | undefined
  /** The corners of its picture. */
  radius: number
  children: ReactNode
}

/** The picture of a saved video. While several are chosen, it is a tick. */
export function Choosable(props: ChoosableProps) {
  const { id, title, label, open, onHold, radius, children } = props
  const isChoosing = useIsChoosing() && onHold !== undefined
  const isChosen = useIsChosen(id)
  const toggle = () => useChoiceStore.getState().toggle(id)
  return (
    <Pressable
      accessibilityRole={isChoosing ? 'checkbox' : 'button'}
      accessibilityLabel={isChoosing ? `Choose: ${title}` : (label ?? undefined)}
      accessibilityState={isChoosing ? { checked: isChosen } : { disabled: !open }}
      accessible={isChoosing || label !== null}
      disabled={!open && !onHold}
      onPress={isChoosing ? toggle : (open ?? undefined)}
      onLongPress={onHold && (() => onHold(id))}
      ground="picture"
      radius={radius}
      isInList
      style={{ minHeight: 48 }}
    >
      {children}
    </Pressable>
  )
}

/** Lies on the picture while several are chosen. */
export function ChosenMark({ id }: { id: string }) {
  const colours = useColours()
  const isChoosing = useIsChoosing()
  const isChosen = useIsChosen(id)
  if (!isChoosing) return null
  return (
    <View style={{ ...FILL, borderWidth: isChosen ? 4 : 0, borderColor: colours.primary }}>
      <View style={{ position: 'absolute', left: isChosen ? 4 : 8, top: isChosen ? 4 : 8 }}>
        <PictureMark isChosen={isChosen} />
      </View>
    </View>
  )
}

const REMOVE = 'Remove from list'

/** How many are chosen, how large they are, and what can be done with all of them. */
export function ChoiceBar() {
  const choice = useChoice()
  // On its side, a phone has no height for a second one.
  const { isLow } = useWindowShape()
  const { fontScale } = useRoom()
  const hasDrive = useHasDrive()
  const isOneLine = isLow && fontScale <= 1.3
  if (!choice) return null
  const { text, note, problem, saved, there, ids, askToDelete, removeAll, all, end } = choice
  const handAll = (hand: typeof share) => {
    const files = there.flatMap(
      ({ file, files }) => files?.flatMap((one) => (one.bytes === null ? [] : one.file)) ?? [file],
    )
    void hand(...files).then((problem) => useHistoryStore.setState({ problem }))
  }
  const words = (
    <View style={{ flex: 1, paddingVertical: 6 }}>
      <Text isBold tone="onChosen">
        {text}
      </Text>
      {note && (
        <Text size="small" tone="onChosen">
          {note}
        </Text>
      )}
      {problem && <Alert tone="onChosen">{problem}</Alert>}
    </View>
  )
  const ends = (
    <>
      {all && (
        <DarkButton accessibilityLabel={CHOOSE_ALL} onPress={all}>
          All
        </DarkButton>
      )}
      <DarkButton onPress={end}>Cancel</DarkButton>
    </>
  )
  const deeds = (
    <>
      {there.length > 0 && (
        <>
          <DarkButton onPress={() => handAll(share)}>Share</DarkButton>
          {hasDrive && <DarkButton onPress={() => handAll(toDrive)}>{GOOGLE_DRIVE}</DarkButton>}
          <DarkButton onPress={askToDelete}>Delete files</DarkButton>
        </>
      )}
      {saved.length === 0 ? (
        <DarkButton onPress={removeAll}>{REMOVE}</DarkButton>
      ) : (
        <MoreMenu title={text} colour="background">
          <MenuGroup name="Open and share">
            {there.length > 0 && (
              <MenuButton onPress={() => useSendStore.getState().show(ids, 'pc')}>
                {sendName('pc')}
              </MenuButton>
            )}
          </MenuGroup>
          <MenuGroup name="Change">
            <MenuButton onPress={() => useCollectionStore.getState().showFor(saved)}>
              {COLLECTIONS}
            </MenuButton>
          </MenuGroup>
          <MenuGroup name="Remove">
            <MenuButton onPress={removeAll}>{REMOVE}</MenuButton>
          </MenuGroup>
        </MoreMenu>
      )}
    </>
  )
  return (
    <DarkLine>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {words}
          {isOneLine && deeds}
          {ends}
        </View>
        {!isOneLine && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -12 }}>{deeds}</View>
        )}
      </View>
    </DarkLine>
  )
}
