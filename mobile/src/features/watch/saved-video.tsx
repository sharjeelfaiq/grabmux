import { useIsHeld } from '@shared/ui/text/video-text-store'
import { FAST, isEdge, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useEventListener } from 'expo'
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { savedFile } from '../../platform/saving'
import { ON_PICTURE, TAG } from '../../ui/colours'
import { Icon } from '../../ui/icon'
import { HOLD_MS } from '../../ui/motion'
import { FILL } from '../../ui/picture'
import { isOwnDoing, noteOwnDoing } from './own-doing'
import { fillsScreen, type Size } from './size'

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
    if (isShown) end()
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
    engine.feel('hold')
    change(
      isEdge(x, screen.width)
        ? { isFast: true, isPaused: false }
        : { isBare: false, areOptionsOpen: true, note: null },
    )
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isPaused ? 'Play' : 'Pause'}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? 'yes' : 'no-hide-descendants'}
      focusable={isShown}
      delayLongPress={HOLD_MS}
      onPress={() => change({ isPaused: !isPaused })}
      onLongPress={({ nativeEvent }) => hold(nativeEvent.locationX)}
      onPressOut={() => change({ isFast: false })}
      style={{ flex: 1 }}
    >
      {/* The view of Expo tells of each touch a second time, and only one around it can stop that. */}
      <View pointerEvents="none" style={FILL}>
        <VideoView
          player={player}
          nativeControls={false}
          onFirstFrameRender={() => isShown && onSeen()}
          contentFit={size && fillsScreen(size, screen) ? 'cover' : 'contain'}
          style={FILL}
        />
      </View>
      {isShown && isPaused && (
        <View
          pointerEvents="none"
          style={[FILL, { alignItems: 'center', justifyContent: 'center' }]}
        >
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: TAG,
            }}
          >
            <Icon name="play" size={36} colour={ON_PICTURE} />
          </View>
        </View>
      )}
    </Pressable>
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
