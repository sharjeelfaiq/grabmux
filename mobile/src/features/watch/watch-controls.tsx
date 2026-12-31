import { formatDuration } from '@shared/common/format-duration'
import { useIsHeld } from '@shared/ui/text/video-text-store'
import { isFromHistory, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useWatched } from '@shared/ui/watch/watch-view'
import { useEventListener } from 'expo'
import type { VideoPlayer } from 'expo-video'
import { useEffect, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { goBack } from '../app/place-store'
import { ON_PICTURE, RADIUS, SHADE, TAG } from '../../ui/colours'
import { IconButton } from '../../ui/icon'
import { useIsTight } from '../../ui/letters'
import { Status, Text } from '../../ui/text'
import { Tag } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'
import { Leaves, useLeavingSoon } from './leaving'
import { drag, forgetDrag } from './own-doing'
import { useScreenReader } from '../../ui/screen-reader'
import { PositionLine } from './position-line'
import { isLowFor, SideButtons } from './side-buttons'
import { Subtitles } from './subtitles'

interface WatchControlsProps {
  now: Shown
  player: VideoPlayer | null
}

/** What lies above the picture. Only its buttons take a touch, and all others reach the picture. */
export function WatchControls({ now, player }: WatchControlsProps) {
  const { at, show, change, isMuted, isBare, isFast, note } = useWatchStore()
  const { isPaused, areOptionsOpen } = useWatchStore()
  const { hasBefore, hasNext, beforeLabel, nextLabel } = useWatched()
  const isVideo = now.kind === 'video'
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const hasReader = useScreenReader()
  // A question or a panel lies above the page.
  const isElsewhere = useIsHeld() || areOptionsOpen
  useLeavingSoon(!isVideo || !player || isPaused || isElsewhere || hasReader)
  const isTight = useIsTight(220)
  const sides = { paddingLeft: insets.left + 8, paddingRight: insets.right + 8 }
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    >
      {!isBare && (
        <Leaves
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingTop: insets.top + 4,
            paddingBottom: 4,
            backgroundColor: SHADE,
            ...sides,
          }}
        >
          <IconButton name="back" label="Back" colour={ON_PICTURE} onPress={() => goBack()} />
          <Text isBold numberOfLines={isTight ? 2 : 1} style={{ flex: 1, color: ON_PICTURE }}>
            {now.title}
          </Text>
          {isVideo && (
            <IconButton
              name={isMuted ? 'muted' : 'sound'}
              label={isMuted ? 'Sound on' : 'Sound off'}
              colour={ON_PICTURE}
              onPress={() => change({ isMuted: !isMuted })}
            />
          )}
        </Leaves>
      )}
      <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'flex-end' }}>
        {!isBare && <FromPlace left={insets.left + 16} />}
        {isFast && <Tag style={{ alignSelf: 'center', top: 12 }}>2x</Tag>}
        {/* With a screen reader, a swipe goes from word to word. */}
        {hasReader && !isBare && (
          <View
            style={{ flex: 1, justifyContent: 'center', gap: 8, paddingRight: insets.right + 8 }}
          >
            <IconButton
              name="up"
              label={beforeLabel}
              colour={ON_PICTURE}
              disabled={!hasBefore}
              accessibilityState={{ disabled: !hasBefore }}
              onPress={() => show(at - 1)}
              style={{ borderRadius: 24, backgroundColor: TAG }}
            />
            <IconButton
              name="down"
              label={nextLabel}
              colour={ON_PICTURE}
              disabled={!hasNext}
              accessibilityState={{ disabled: !hasNext }}
              onPress={() => show(at + 1)}
              style={{ borderRadius: 24, backgroundColor: TAG }}
            />
          </View>
        )}
      </View>
      <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <View
          pointerEvents="none"
          style={{
            flex: 1,
            marginBottom: 14,
            marginRight: 16 + (isBare ? insets.right : 0),
            // Beside the row of buttons it is in the middle of the picture, if there is room.
            marginLeft: insets.left + (!isBare && isLowFor(height) && width >= ROOMY ? ROW : 16),
          }}
        >
          {isVideo && player && <Subtitles player={player} />}
        </View>
        {!isBare && (
          <Leaves>
            <SideButtons now={now} />
          </Leaves>
        )}
      </View>
      {note && (
        <View
          pointerEvents="none"
          style={{
            margin: 16,
            marginTop: 0,
            padding: 12,
            borderRadius: 8,
            backgroundColor: TAG,
          }}
        >
          <Status style={{ color: ON_PICTURE }}>{note}</Status>
        </View>
      )}
      {!isBare && (isVideo || !isFromHistory(now)) ? (
        <Leaves style={{ paddingBottom: insets.bottom + 4, backgroundColor: SHADE, ...sides }}>
          {isVideo && <Position player={player} />}
          {!isFromHistory(now) && (
            <Text
              size="small"
              style={{ paddingHorizontal: 12, paddingVertical: 8, color: ON_PICTURE }}
            >
              Ask the person who posted it before you share it.
            </Text>
          )}
        </Leaves>
      ) : (
        <View pointerEvents="none" style={{ height: insets.bottom }} />
      )}
    </View>
  )
}

/** Says for a moment that a long video did not begin at its beginning. */
function FromPlace({ left }: { left: number }) {
  const { from, startOver } = useWatchStore()
  if (from === null) return null
  return (
    <View
      style={{
        ...{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 16 },
        ...{ alignSelf: 'flex-start', marginLeft: left, marginRight: 16, marginTop: 8 },
        ...{ paddingHorizontal: 14, borderRadius: RADIUS.medium, backgroundColor: TAG },
      }}
    >
      <Status style={{ color: ON_PICTURE }}>From {formatDuration(from)}</Status>
      <Pressable
        accessibilityRole="button"
        onPress={startOver}
        ground="picture"
        inset={{ x: -8, y: 4 }}
        style={{ minHeight: 48, justifyContent: 'center' }}
      >
        <Text isBold style={{ color: ON_PICTURE, textDecorationLine: 'underline' }}>
          From the beginning
        </Text>
      </Pressable>
    </View>
  )
}

/** The width of the buttons beside each other, and of a window with room for more. */
const ROW = 256
const ROOMY = 800

function Position({ player }: { player: VideoPlayer | null }) {
  return player && <PositionOf player={player} />
}

function PositionOf({ player }: { player: VideoPlayer }) {
  const [time, setTime] = useState(() => player.currentTime)
  const [all, setAll] = useState(() => player.duration)
  // A player that is paused does not say that it went somewhere.
  const goTo = useWatchStore((state) => state.goTo)
  const [lastAim, setLastAim] = useState(goTo)
  if (goTo !== lastAim) {
    setLastAim(goTo)
    if (goTo) setTime(goTo.seconds)
  }
  useEffect(() => forgetDrag, [])
  useEventListener(player, 'timeUpdate', ({ currentTime }) => setTime(currentTime))
  useEventListener(player, 'sourceLoad', ({ duration }) => setAll(duration))
  const seek = (wanted: number) => {
    Object.assign(player, { currentTime: wanted })
    setTime(wanted)
    // The player says it only when it has arrived, and the user may leave before.
    useWatchStore.getState().tell(wanted, all)
  }
  const follow = (wanted: number | null) =>
    drag(player, wanted === null ? null : Math.min(wanted, all - 0.1))
  return <PositionLine now={time} all={all} onSeek={seek} onDrag={follow} isOnPicture />
}
