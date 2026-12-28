import { useIsHeld } from '@shared/ui/text/video-text-store'
import { useWatched, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import type { VideoPlayer } from 'expo-video'
import { useEffect, useRef, useState } from 'react'
import { FlatList, View } from 'react-native'
import engine from '../../modules/grabmux-engine'
import { DeleteDialog } from '../features/saved/delete-dialog'
import { watchReturn } from '../features/watch/own-doing'
import { SavedPhoto } from '../features/watch/saved-photo'
import { SavedVideo } from '../features/watch/saved-video'
import type { Size } from '../features/watch/size'
import { WatchControls } from '../features/watch/watch-controls'
import { useWatchKeys } from '../features/watch/watch-keys'
import { WatchOptions } from '../features/watch/watch-options'
import { hasOptions } from '../features/statuses/open-status'
import { hasMotion } from '../ui/motion'

/** One saved video, photo or status at a time. A swipe goes to the one before or after it. */
export function WatchPage() {
  const { list, isFast, areOptionsOpen } = useWatchStore()
  const { now } = useWatched()
  const isBelow = useIsHeld()
  const [screen, setScreen] = useState<Size | null>(null)
  const [lastPlayer, setPlayer] = useState<VideoPlayer | null>(null)
  // Beside a photo, the player of the video before it is on its way out.
  const player = now?.kind === 'video' ? lastPlayer : null
  useWatchKeys(player)
  useEffect(pauseWithPhone, [])
  if (!list || !now) return null
  return (
    <View
      style={{ flex: 1, backgroundColor: '#000000' }}
      onLayout={({ nativeEvent: { layout } }) =>
        setScreen({ width: layout.width, height: layout.height })
      }
    >
      {screen && (
        <Pages list={list} screen={screen} isHeld={isBelow || isFast} onPlayer={setPlayer} />
      )}
      <WatchControls key={now.key} now={now} player={player} />
      {areOptionsOpen && hasOptions(now) && <WatchOptions now={now} player={player} />}
      <DeleteDialog />
    </View>
  )
}

interface PagesProps {
  list: Shown[]
  screen: Size
  /** Only one finger holds the picture, or a question lies above it. */
  isHeld: boolean
  onPlayer: (player: VideoPlayer) => void
}

/** All below each other. Only the one in view and the next one are loaded. */
function Pages({ list, screen, isHeld, onPlayer }: PagesProps) {
  const { at, show } = useWatchStore()
  const pages = useRef<FlatList>(null)
  /** Where the user or this page has scrolled to. */
  const shown = useRef({ at, height: screen.height })
  const { height } = screen
  /** The page that lies under the finger the most, while there is one. */
  const under = useRef<number | null>(null)
  useEffect(() => {
    const before = shown.current
    shown.current = { at, height }
    if (before.at === at && before.height === height) return
    const isNear = before.height === height && Math.abs(before.at - at) === 1
    pages.current?.scrollToOffset({ offset: at * height, animated: isNear && hasMotion() })
  }, [at, height, list])
  return (
    <FlatList
      ref={pages}
      data={list}
      keyExtractor={({ key }) => key}
      extraData={at}
      pagingEnabled
      // Only with a size of its own is a short flick enough. Otherwise it has to reach half the screen.
      snapToInterval={height}
      disableIntervalMomentum
      scrollEnabled={!isHeld}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      initialScrollIndex={at}
      getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
      initialNumToRender={1}
      maxToRenderPerBatch={2}
      windowSize={3}
      scrollEventThrottle={32}
      onScrollBeginDrag={() => void (under.current = at)}
      onScroll={({ nativeEvent }) => {
        const next = Math.round(nativeEvent.contentOffset.y / height)
        if (under.current === null || under.current === next) return
        // Letting go counts from here on.
        if (next !== at) engine.feel('pass')
        under.current = next
      }}
      onScrollEndDrag={() => void (under.current = null)}
      onMomentumScrollEnd={({ nativeEvent }) => {
        const wanted = Math.round(nativeEvent.contentOffset.y / height)
        shown.current = { at: wanted, height }
        show(wanted)
      }}
      renderItem={({ item, index }) => (
        <View style={screen}>
          {(index === at || index === at + 1) &&
            (item.kind === 'photo' ? (
              <SavedPhoto one={item} isShown={index === at} />
            ) : (
              <SavedVideo one={item} screen={screen} isShown={index === at} onPlayer={onPlayer} />
            ))}
        </View>
      )}
    />
  )
}

/** Nothing plays behind another app, and nothing goes on loudly without the headphones. */
function pauseWithPhone(): () => void {
  const pause = () => useWatchStore.getState().change({ isPaused: true, isFast: false })
  const stopWatching = watchReturn(pause)
  const out = engine.addListener('onHeadphonesOut', pause)
  void engine.watchHeadphones(true)
  return () => {
    stopWatching()
    out.remove()
    void engine.watchHeadphones(false)
  }
}
