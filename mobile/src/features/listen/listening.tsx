import { SLEEPS, STEP_SECONDS, TURNS, useListenStore } from '@shared/ui/listen/listen-store'
import { useListening } from '@shared/ui/listen/listen-view'
import { SPEEDS } from '@shared/ui/watch/watch-store'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Button } from '../../ui/button'
import { RADIUS, useColours } from '../../ui/colours'
import { Icon, IconButton } from '../../ui/icon'
import { Sheet, SHEET_PADDING, SheetTitle } from '../../ui/sheet'
import { Status, Text } from '../../ui/text'
import { WordTabs } from '../../ui/word-tabs'
import { FavouriteButton } from '../saved/favourite'
import { SavedPicture } from '../video/picture'
import { PositionLine } from '../watch/position-line'

export const LISTEN_LINE_HEIGHT = 60

/** What is being heard. It stands above the bar, and at the end of the other pages. */
export function ListenLine({ isCard }: { isCard?: boolean }) {
  const colours = useColours()
  const heard = useListening()
  const { isPaused, turn, close, showLarge } = useListenStore()
  if (!heard || heard.isWatchPage) return null
  const { now } = heard
  return (
    <View
      accessibilityLabel="Listening"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: LISTEN_LINE_HEIGHT,
        paddingLeft: isCard ? 8 : 16,
        borderTopWidth: 1,
        borderColor: colours.border,
        backgroundColor: isCard ? colours.card : undefined,
        ...(isCard && { borderWidth: 1, borderRadius: RADIUS.sheet }),
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Show player: ${now.title}`}
        onPress={() => showLarge(true)}
        style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <View style={{ width: 64 }}>
          <SavedPicture
            videoId={now.item.videoId}
            isSmall
            style={{ borderRadius: RADIUS.medium }}
          />
        </View>
        <Text isBold numberOfLines={1} style={{ flex: 1 }}>
          {now.title}
        </Text>
      </Pressable>
      <IconButton
        name={isPaused ? 'play' : 'pause'}
        label={isPaused ? 'Play' : 'Pause'}
        onPress={turn}
      />
      <IconButton name="close" label="Stop listening" onPress={close} />
    </View>
  )
}

/** The large view of it, with everything that can be chosen. */
export function ListenPanel() {
  const isLarge = useListenStore((state) => state.isLarge)
  return isLarge && <Large />
}

function Large() {
  const colours = useColours()
  const heard = useListening()
  const store = useListenStore()
  const { at, isPaused, seconds, all, speed, sleep, show, step } = store
  if (!heard) return null
  const { now, note, turns, place, hasBefore, hasNext } = heard
  const close = () => store.showLarge(false)
  return (
    <Sheet label="Listening" onClose={close}>
      <SheetTitle title={now.title} onClose={close} />
      <SavedPicture videoId={now.item.videoId} style={{ borderRadius: RADIUS.large }} />
      <View
        style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -12, marginRight: -4 }}
      >
        <View style={{ flex: 1 }}>
          <PositionLine now={seconds} all={all} onSeek={store.seek} />
        </View>
        <FavouriteButton id={now.item.id} onProblem={(note) => useListenStore.setState({ note })} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          name="before"
          label="The one before"
          disabled={!hasBefore}
          onPress={() => show(at - 1)}
        />
        <Button
          variant="plain"
          accessibilityLabel={`Back ${STEP_SECONDS} seconds`}
          onPress={() => step(-STEP_SECONDS)}
        >
          {`−${STEP_SECONDS} s`}
        </Button>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isPaused ? 'Play' : 'Pause'}
          onPress={store.turn}
          style={({ pressed }) => ({
            width: 64,
            height: 64,
            borderRadius: 32,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? colours['primary-hover'] : colours.primary,
          })}
        >
          <Icon name={isPaused ? 'play' : 'pause'} size={30} colour="primary-foreground" />
        </Pressable>
        <Button
          variant="plain"
          accessibilityLabel={`Forward ${STEP_SECONDS} seconds`}
          onPress={() => step(STEP_SECONDS)}
        >
          {`+${STEP_SECONDS} s`}
        </Button>
        <IconButton
          name="after"
          label="The next one"
          disabled={!hasNext}
          onPress={() => show(at + 1)}
        />
      </View>
      {note && (
        <Status size="small" tone="muted">
          {note}
        </Status>
      )}
      <View style={{ marginHorizontal: -SHEET_PADDING, gap: 8 }}>
        <Named name="Speed">
          <WordTabs
            label="Speed"
            role="radio"
            choices={SPEEDS}
            chosen={speed}
            onChange={store.setSpeed}
          />
        </Named>
        {turns && (
          <Named name={`Order, ${place}`}>
            <WordTabs
              label="Order"
              role="radio"
              choices={TURNS}
              chosen={turns.chosen}
              onChange={store.mix}
            />
          </Named>
        )}
        <Named name="Stop by itself">
          <WordTabs
            label="Stop by itself"
            role="radio"
            choices={SLEEPS}
            chosen={sleep}
            onChange={store.setSleep}
          />
        </Named>
      </View>
    </Sheet>
  )
}

const Named = ({ name, children }: { name: string; children: ReactNode }) => (
  <View>
    <Text size="small" tone="muted" style={{ paddingHorizontal: SHEET_PADDING }}>
      {name}
    </Text>
    {children}
  </View>
)
