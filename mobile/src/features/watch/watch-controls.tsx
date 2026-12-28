import { isFromHistory, useWatched, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useEventListener } from 'expo'
import type { VideoPlayer } from 'expo-video'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { goBack } from '../app/place-store'
import { ON_PICTURE, TAG } from '../../ui/colours'
import { IconButton } from '../../ui/icon'
import { Status, Text } from '../../ui/text'
import { Tag } from '../video/picture'
import { PositionLine } from './position-line'
import { SideButtons } from './side-buttons'

interface WatchControlsProps {
  now: Shown
  player: VideoPlayer | null
}

/** What lies above the picture. Only its buttons take a touch, and all others reach the picture. */
export function WatchControls({ now, player }: WatchControlsProps) {
  const { at, show, change, isMuted, isBare, isFast, note } = useWatchStore()
  const { hasBefore, hasNext, beforeLabel, nextLabel } = useWatched()
  const isVideo = now.kind === 'video'
  const insets = useSafeAreaInsets()
  const hasReader = useScreenReader()
  const sides = { paddingLeft: insets.left + 8, paddingRight: insets.right + 8 }
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    >
      {!isBare && (
        <View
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
          <Text isBold numberOfLines={1} style={{ flex: 1, color: ON_PICTURE }}>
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
        </View>
      )}
      <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'flex-end' }}>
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
      {!isBare && <SideButtons now={now} />}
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
        <View style={{ paddingBottom: insets.bottom + 4, backgroundColor: SHADE, ...sides }}>
          {isVideo && <Position player={player} />}
          {!isFromHistory(now) && (
            <Text
              size="small"
              style={{ paddingHorizontal: 12, paddingVertical: 8, color: ON_PICTURE }}
            >
              Ask the person who posted it before you share it.
            </Text>
          )}
        </View>
      ) : (
        <View pointerEvents="none" style={{ height: insets.bottom }} />
      )}
    </View>
  )
}

/** Behind words, which have to be read on every picture. */
const SHADE = 'rgba(10, 12, 11, 0.5)'

function Position({ player }: { player: VideoPlayer | null }) {
  return player && <PositionOf player={player} />
}

function PositionOf({ player }: { player: VideoPlayer }) {
  const [time, setTime] = useState(() => player.currentTime)
  const [all, setAll] = useState(() => player.duration)
  useEventListener(player, 'timeUpdate', ({ currentTime }) => setTime(currentTime))
  useEventListener(player, 'sourceLoad', ({ duration }) => setAll(duration))
  const seek = (wanted: number) => {
    Object.assign(player, { currentTime: wanted })
    setTime(wanted)
  }
  return <PositionLine now={time} all={all} onSeek={seek} isOnPicture />
}

function useScreenReader(): boolean {
  const [isOn, setIsOn] = useState(false)
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setIsOn)
    const change = AccessibilityInfo.addEventListener('screenReaderChanged', setIsOn)
    return () => change.remove()
  }, [])
  return isOn
}
