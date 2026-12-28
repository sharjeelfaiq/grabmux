import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import {
  CHOOSE_ALL,
  useChoice,
  useChoiceStore,
  useIsChoosing,
  useIsChosen,
} from '@shared/ui/saved/choice-store'
import { create } from 'zustand'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { PictureMark } from '../../ui/choice'
import { useColours } from '../../ui/colours'
import { DarkButton, DarkLine } from '../../ui/dark-line'
import { MenuButton, MoreMenu } from '../../ui/more-menu'
import { FILL } from '../../ui/picture'
import { Alert, Text } from '../../ui/text'
import { share } from './share'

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
  children: ReactNode
}

/** The picture of a saved video. While several are chosen, it is a tick. */
export function Choosable({ id, title, label, open, onHold, children }: ChoosableProps) {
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

/** The dark line lies above the page, which leaves this much more room at its end. */
const useHeight = create(() => 0)
export const useChoiceRoom = (): number => {
  const height = useHeight()
  return useIsChoosing() ? height + 8 : 0
}

/** How many are chosen, how large they are, and what can be done with all of them. */
export function ChoiceBar() {
  const choice = useChoice()
  if (!choice) return null
  const { text, note, problem, saved, there, ids, askToDelete, removeAll, all, end } = choice
  const shareAll = () => {
    const files = there.flatMap(
      ({ file, files }) => files?.flatMap((one) => (one.bytes === null ? [] : one.file)) ?? [file],
    )
    void share(...files).then((problem) => useHistoryStore.setState({ problem }))
  }
  return (
    <DarkLine>
      <View
        onLayout={({ nativeEvent }) => useHeight.setState(nativeEvent.layout.height, true)}
        style={{ flex: 1 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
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
          {all && (
            <DarkButton accessibilityLabel={CHOOSE_ALL} onPress={all}>
              All
            </DarkButton>
          )}
          <DarkButton onPress={end}>Cancel</DarkButton>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -12 }}>
          {there.length > 0 && (
            <>
              <DarkButton onPress={shareAll}>Share</DarkButton>
              <DarkButton onPress={askToDelete}>Delete files</DarkButton>
            </>
          )}
          {saved.length === 0 ? (
            <DarkButton onPress={removeAll}>{REMOVE}</DarkButton>
          ) : (
            <MoreMenu title={text} colour="background">
              <MenuButton onPress={() => useCollectionStore.getState().showFor(saved)}>
                {COLLECTIONS}
              </MenuButton>
              {there.length > 0 && (
                <MenuButton onPress={() => useSendStore.getState().show(ids)}>
                  {sendName()}
                </MenuButton>
              )}
              <MenuButton onPress={removeAll}>{REMOVE}</MenuButton>
            </MoreMenu>
          )}
        </View>
      </View>
    </DarkLine>
  )
}
