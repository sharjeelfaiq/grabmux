import { SLEEPS, STEP_SECONDS, TURNS, useListenStore } from '@shared/ui/listen/listen-store'
import { useListening } from '@shared/ui/listen/listen-view'
import { SPEEDS } from '@shared/ui/watch/watch-store'
import { useState, type ReactNode } from 'react'
import { Animated, View } from 'react-native'
import { Button } from '../../ui/button'
import { useColours } from '../../ui/colours'
import { Icon, IconButton } from '../../ui/icon'
import { Sheet, SHEET_PADDING, SheetTitle } from '../../ui/sheet'
import { Status, Text } from '../../ui/text'
import { WordTabs } from '../../ui/word-tabs'
import { FavouriteButton } from '../saved/favourite'
import { SavedPicture } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'
import type { Box } from '../saved/picture-places'
import { PositionLine } from '../watch/position-line'
import { hearHeight, pullDown, usePlayerWay, way } from './player-way'

/** The large view of it, with everything that can be chosen. */
export function ListenPanel() {
  const isShown = usePlayerWay(({ state }) => state !== 'closed')
  return isShown && <Large />
}

function Large() {
  const colours = useColours()
  const heard = useListening()
  const { state, isPulled, from } = usePlayerWay()
  /** Where the sheet and its picture are once they have arrived. */
  const [rest, setRest] = useState<Box | null>(null)
  const [own, setOwn] = useState<Box | null>(null)
  const store = useListenStore()
  const { at, isPaused, seconds, all, speed, sleep, show, step } = store
  if (!heard) return null
  const { now, note, turns, place, hasBefore, hasNext } = heard
  const isFlying = from !== null && own !== null && rest !== null && (state !== 'open' || isPulled)
  const close = () => store.showLarge(false)
  return (
    <Sheet
      label="Listening"
      onClose={close}
      rise={{
        ...{ way, isMoving: state === 'moving', onPull: pullDown },
        onRest: (box) => {
          setRest(box)
          hearHeight(box.height)
        },
        cover: isFlying && <Flying videoId={now.item.videoId} from={from} to={own} sheet={rest} />,
      }}
    >
      <SheetTitle title={now.title} onClose={close} />
      <View
        onLayout={({ nativeEvent }) => setOwn(nativeEvent.layout)}
        style={{ opacity: isFlying ? 0 : 1 }}
      >
        <SavedPicture videoId={now.item.videoId} />
      </View>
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
          ground="signal"
          radius={32}
          hasGround
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colours.primary,
          }}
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
        <Named name="Stop playing">
          <WordTabs
            label="Stop playing"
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

interface FlyingProps {
  videoId: string
  /** The picture of the line in the window. */
  from: Box
  /** The large one in its sheet. */
  to: Box
  sheet: Box
}
/** The picture between the line and its place in the sheet. It moves with the sheet, so it only adds what is missing. */
function Flying({ videoId, from, to, sheet }: FlyingProps) {
  const between = (start: number, end: number) =>
    way.interpolate({ inputRange: [0, 1], outputRange: [start, end] })
  const middle = ({ x, y, width, height }: Box) => ({ x: x + width / 2, y: y + height / 2 })
  const [small, large] = [middle(from), middle(to)]
  return (
    <Animated.View
      testID="flying"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{
        ...{ position: 'absolute', left: to.x, top: to.y, width: to.width, height: to.height },
        transform: [
          { translateX: between(small.x - sheet.x - large.x, 0) },
          { translateY: between(small.y - sheet.y - sheet.height - large.y, 0) },
          { scale: between(from.width / to.width, 1) },
        ],
      }}
    >
      <SavedPicture videoId={videoId} isSmall />
    </Animated.View>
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
