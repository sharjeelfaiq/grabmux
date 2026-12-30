import { SLEEPS, TURNS, useListenStore } from '@shared/ui/listen/listen-store'
import { useListening } from '@shared/ui/listen/listen-view'
import { SPEEDS } from '@shared/ui/watch/watch-store'
import { useState } from 'react'
import { Animated, useWindowDimensions, View } from 'react-native'
import { Named } from '../../ui/layout'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Status } from '../../ui/text'
import { Connected } from '../../ui/connected'
import { FavouriteButton } from '../saved/favourite'
import { SavedPicture } from '../../ui/picture'
import { Rows } from '../../ui/rows/group'
import { SelectRow } from '../../ui/select'
import type { Box } from '../saved/picture-places'
import { PositionLine } from '../watch/position-line'
import { PlayButtons } from './play-buttons'
import { catching, hearHeight, pullDown, usePlayerWay, way } from './player-way'

/** The large view of it, with everything that can be chosen. */
export function ListenPanel() {
  const isShown = usePlayerWay(({ state }) => state !== 'closed')
  return isShown && <Large />
}

/** The picture takes no more of the height of the window. */
const PICTURE = 0.3

function Large() {
  const { height } = useWindowDimensions()
  const heard = useListening()
  const { state, isPulled, from } = usePlayerWay()
  /** Where the sheet and its picture are once they have arrived. */
  const [rest, setRest] = useState<Box | null>(null)
  const [own, setOwn] = useState<Box | null>(null)
  const store = useListenStore()
  const { seconds, all, speed, sleep } = store
  if (!heard) return null
  const { now, note, turns, place } = heard
  const isFlying = from !== null && own !== null && rest !== null && (state !== 'open' || isPulled)
  const close = () => store.showLarge(false)
  return (
    <Sheet
      label="Listening"
      onClose={close}
      rise={{
        ...{ way, isMoving: state === 'moving', onPull: pullDown, touches: catching },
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
        style={{
          ...{ opacity: isFlying ? 0 : 1, alignSelf: 'center' },
          // On a phone on its side, the buttons come before a large picture.
          ...{ width: '100%', maxWidth: (height * PICTURE * 16) / 9 },
        }}
      >
        <SavedPicture videoId={now.item.videoId} />
      </View>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -12, marginRight: -4 }}
      >
        <View style={{ flex: 1 }}>
          <PositionLine now={seconds} all={all} onSeek={store.seek} />
        </View>
        <FavouriteButton
          isOnPage
          id={now.item.id}
          onProblem={(note) => useListenStore.setState({ note })}
        />
      </View>
      <PlayButtons heard={heard} />
      {note && (
        <Status size="small" tone="muted">
          {note}
        </Status>
      )}
      <Named isRead name="Speed">
        <Connected label="Speed" choices={SPEEDS} chosen={speed} onChange={store.setSpeed} />
      </Named>
      <Rows>
        {turns && (
          <SelectRow
            label="Order"
            about={place}
            options={TURNS}
            value={turns.chosen}
            onChange={store.mix}
          />
        )}
        <SelectRow label="Stop playing" options={SLEEPS} value={sleep} onChange={store.setSleep} />
      </Rows>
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
