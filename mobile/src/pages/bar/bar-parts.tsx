import { useHome } from '@shared/ui/home'
import { useIsChoosing } from '@shared/ui/saved/choice-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { Activity, useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react'
import {
  AppState,
  I18nManager,
  ScrollView,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import engine from '../../../modules/grabmux-engine'
import { SteadySwipe } from '../../../modules/grabmux-engine/steady-swipe'
import { passBy, showBarPlace, usePassing, type BarPlace } from '../../features/app/place-store'
import { useIsDragging } from '../../features/saved/drag-page'
import { useStatusStore } from '../../features/statuses/status-store'
import { useIsTyping } from '../../ui/keyboard'
import { OwnWidth, RAIL_WIDTH, useWindowShape } from '../../ui/room'
import { followFinger, markPart, usePartsInRow } from './bar-mark'
import { DownloadingPage } from '../downloading-page'
import { FirstPage } from '../first-page'
import { moveParts } from '../moving-parts'
import { SavedPage } from '../saved-page'
import { StatusPage } from '../status-page'

/** Only then the parts beside the shown one are made ready, so that nothing waits for them. */
const READY_AFTER_MS = 1000

/** The parts of the bar beside each other. Android itself moves them with the finger. */
export function BarParts({ place }: { place: BarPlace }) {
  useHistoryNews(place)
  const places = usePartsInRow()
  const at = places.indexOf(place)
  // Somebody may swipe on before the row has come to rest.
  const passing = usePassing()
  const near = places.indexOf(passing ?? place)
  const [isReady, setIsReady] = useState(false)
  const [isMoving, setIsMoving] = useState(false)
  const isTyping = useIsTyping()
  // A finger that chooses stays on its page.
  const hasTicks = useStatusStore(({ ticked }) => ticked.length > 0)
  const isDragging = useIsDragging()
  const isHeld = useIsChoosing() || hasTicks || isDragging
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const [measured, setMeasured] = useState<number | null>(null)
  const beside = insets.left + insets.right + (useWindowShape().hasRail ? RAIL_WIDTH : 0)
  const width = measured ?? window.width - beside
  const row = useRef<ComponentRef<typeof ScrollView>>(null)
  const isTouched = useRef(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), READY_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])
  // Also after the phone was turned, or once WhatsApp was found.
  useLayoutEffect(() => {
    row.current?.scrollTo({ x: at * width, animated: false })
  }, [at, width, places.length])
  // The bar is drawn after the parts, and React Native moves only what it has drawn.
  useEffect(() => markPart(at, width), [at, width, places.length])
  useEffect(() => () => passBy(null), [])

  type Moved = NativeSyntheticEvent<NativeScrollEvent>
  const nearest = ({ nativeEvent }: Moved) =>
    places[
      Math.min(Math.max(Math.round(nativeEvent.contentOffset.x / width), 0), places.length - 1)
    ]!
  // A screen reader and a keyboard move the row too, without a finger.
  const move = (event: Moved) => {
    const isAway = Math.abs(event.nativeEvent.contentOffset.x - at * width) > 1
    setIsMoving(isAway)
    const next = isAway ? nearest(event) : null
    // Letting go counts from here on.
    if (isTouched.current && next && next !== place && next !== passing) engine.feel('pass')
    passBy(next)
  }
  const arrive = (event: Moved) => {
    setIsMoving(false)
    passBy(null)
    const next = nearest(event)
    markPart(places.indexOf(next), width)
    showBarPlace(next)
  }
  return (
    <SteadySwipe
      style={{ flex: 1, direction: 'ltr' }}
      onLayout={({ nativeEvent }) => setMeasured(nativeEvent.layout.width)}
    >
      <ScrollView
        ref={row}
        testID="parts"
        horizontal
        pagingEnabled
        scrollEnabled={!isTyping && !isHeld}
        showsHorizontalScrollIndicator={false}
        // Nothing lies beyond the first and the last one, and nothing bounces.
        overScrollMode="never"
        keyboardShouldPersistTaps="handled"
        contentOffset={{ x: at * width, y: 0 }}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          isTouched.current = true
          followFinger(row.current)
          setIsMoving(true)
        }}
        onScrollEndDrag={() => void (isTouched.current = false)}
        onScroll={move}
        onMomentumScrollEnd={arrive}
        style={{ flex: 1 }}
      >
        {places.map((name, index) => {
          const isShown = name === place || (isMoving && Math.abs(index - near) <= 1)
          return (
            <View key={name} style={{ width, direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}>
              {(isShown || isReady) && (
                <Activity mode={isShown ? 'visible' : 'hidden'}>
                  <OwnWidth value={width}>
                    <Part name={name} />
                  </OwnWidth>
                </Activity>
              )}
            </View>
          )
        })}
      </ScrollView>
    </SteadySwipe>
  )
}

function Part({ name }: { name: BarPlace }) {
  const { isLoaded, isFirst, queue } = useHome()
  if (name === 'statuses') return <StatusPage />
  if (!isLoaded) return null
  if (name === 'downloading') return <DownloadingPage queue={queue} />
  return isFirst ? <FirstPage /> : <SavedPage />
}

/** Files may have been moved while another part or another app was in front. */
function useHistoryNews(place: BarPlace): void {
  const load = useHistoryStore((state) => state.load)
  useEffect(moveParts, [])
  useEffect(() => {
    if (place === 'statuses') return
    void load()
    const change = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load()
    })
    return () => change.remove()
  }, [load, place])
}
