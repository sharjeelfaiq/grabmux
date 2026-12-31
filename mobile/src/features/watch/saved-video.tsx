import { useIsHeld } from '@shared/ui/text/video-text-store'
import { FAST, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { isEdge } from '@shared/ui/watch/watch-ways'
import { useEventListener } from 'expo'
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video'
import { useEffect, useState } from 'react'
import { Animated } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { savedFile } from '../../platform/saving'
import { HOLD_MS } from '../../ui/motion'
import { FILL } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'
import { useShownSize } from './fills'
import { MarkedHeart } from './marked-heart'
import { isDragged, isOwnDoing, noteOwnDoing } from './own-doing'
import { PinchRoom, usePinch } from './pinch'
import { PlaySign } from './play-sign'
import type { Size } from './size'
import { useFavouriteAction, useTaps } from './taps'

/** The file is on this phone, so a little ahead is enough, and memory stays low. */
const BUFFER = { preferredForwardBufferDuration: 10, maxBufferBytes: 32_000_000 }

/** Sets up a player. The rest follows what the user chooses. */
function prepare(player: VideoPlayer): void {
  player.timeUpdateEventInterval = 0.25
  player.bufferOptions = BUFFER
}

interface SavedVideoProps {
  one: Shown
  screen: Size
  /** The next one is only made ready. */
  isShown: boolean
  onPlayer: (player: VideoPlayer) => void
  /** Its first picture is on the screen. */
  onSeen: () => void
}

/** Plays one file, and knows the touches on its picture. */
export function SavedVideo({ one, screen, isShown, onPlayer, onSeen }: SavedVideoProps) {
  const player = useVideoPlayer(savedFile(one.file).address, prepare)
  const isHeld = useIsHeld()
  const { goTo, isPaused, isMuted, isFast, speed, after, change, tell, end, fail } = useWatchStore()
  const [size, setSize] = useState<Size | null>(null)
  const [isBroken, setIsBroken] = useState(false)
  const plays = isShown && !isPaused && !isHeld
  const { scale, touches } = usePinch(size, screen, isShown)
  const { tap, rest, marked } = useTaps(one, isShown)
  useSetting(player, 'loop', after === 'repeat')
  useSetting(player, 'muted', isMuted)
  useSetting(player, 'playbackRate', isFast && isShown ? FAST : speed)
  useEffect(() => {
    noteOwnDoing()
    if (plays) player.play()
    else player.pause()
  }, [player, plays])
  useEffect(() => {
    if (isShown && goTo) Object.assign(player, { currentTime: goTo.seconds })
  }, [player, isShown, goTo])
  useEffect(() => {
    if (isShown) onPlayer(player)
  }, [player, isShown, onPlayer])
  useEffect(() => {
    if (isShown) useShownSize.setState({ size })
  }, [isShown, size])
  useEffect(() => {
    if (isShown && isBroken) void fail()
  }, [isShown, isBroken, fail])
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') setIsBroken(true)
  })
  useEventListener(player, 'sourceLoad', ({ availableVideoTracks }) => {
    const track = availableVideoTracks.find(({ isSupported }) => isSupported)
    // Without a picture, this phone can play only the sound of the file.
    if (track) setSize(track.size)
    else setIsBroken(true)
  })
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (isShown) tell(currentTime, player.duration)
  })
  useEventListener(player, 'playToEnd', () => {
    if (isShown && !isDragged(player)) end()
  })
  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying && !plays) {
      // A button on the headphones, which Android gives to the player itself.
      if (isShown && !isHeld && !isOwnDoing()) change({ isPaused: false })
      else player.pause()
    }
    // The same button, a call or another app that plays something.
    const isStopped = !isPlaying && plays && !player.playing && player.status === 'readyToPlay'
    if (isStopped && !isOwnDoing()) change({ isPaused: true })
  })

  const hold = (x: number) => {
    rest()
    engine.feel('hold')
    change(
      isEdge(x, screen.width)
        ? { isFast: true, isPaused: false }
        : { isBare: false, areOptionsOpen: true, note: null },
    )
  }
  return (
    <PinchRoom touches={touches}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isPaused ? 'Play' : 'Pause'}
        {...useFavouriteAction(one)}
        accessibilityElementsHidden={!isShown}
        importantForAccessibility={isShown ? 'yes' : 'no-hide-descendants'}
        focusable={isShown}
        delayLongPress={HOLD_MS}
        onPress={tap}
        onLongPress={({ nativeEvent }) => hold(nativeEvent.locationX)}
        onPressOut={() => change({ isFast: false })}
        ground="picture"
        radius={0}
        // The film answers, because it stops or goes on.
        isQuiet
        style={{ flex: 1 }}
      >
        {/* The view of Expo tells of each touch a second time, and only one around it can stop that. */}
        <Animated.View
          testID="scaled"
          pointerEvents="none"
          style={[FILL, { transform: [{ scale }] }]}
        >
          <VideoView
            player={player}
            nativeControls={false}
            onFirstFrameRender={() => isShown && onSeen()}
            contentFit="contain"
            style={FILL}
          />
        </Animated.View>
        {isShown && <PlaySign isPaused={isPaused} />}
        {isShown && marked && <MarkedHeart key={marked.count} {...marked} />}
      </Pressable>
    </PinchRoom>
  )
}

function useSetting<K extends 'loop' | 'muted' | 'playbackRate'>(
  player: VideoPlayer,
  name: K,
  value: VideoPlayer[K],
): void {
  useEffect(() => {
    Object.assign(player, { [name]: value })
  }, [player, name, value])
}
