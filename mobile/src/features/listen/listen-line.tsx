import { useListenStore } from '@shared/ui/listen/listen-store'
import { useListening } from '@shared/ui/listen/listen-view'
import type { Watched } from '@shared/ui/watch/watch-store'
import { use, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Animated, View, type GestureResponderEvent } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { RADIUS, useColours, useRaised } from '../../ui/colours'
import { IconButton } from '../../ui/icon'
import { FingerSpeed, hasMotion, PULL, springing } from '../../ui/motion'
import { IsCovered } from '../../ui/moving-page'
import { FILL, SavedPicture } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'
import { Text } from '../../ui/text'
import type { ShownView } from '../saved/picture-places'
import { letGo, pullUp, seePicture, usePlayerWay } from './player-way'

const LINE_HEIGHT = 60
/** So many dp a finger goes before it pulls or swipes. */
const SLOP = 10
/** At the first and the last one, the line gives way by so much. */
const GIVES = 24
/** And it goes only this part of the way of the finger. */
const GIVES_LESS = 4
/** The player has not gone on by then, so the line shows again what is heard. */
const LATE_MS = 2000

/** What is being heard. It stands above the bar, and at the end of the other pages. */
export function ListenLine({ isCard }: { isCard?: boolean }) {
  const heard = useListening()
  if (!heard || heard.isWatchPage) return null
  return <Line isCard={isCard} now={heard.now} />
}

function Line({ isCard, now }: { isCard: boolean | undefined; now: Watched }) {
  const colours = useColours()
  const raised = useRaised()
  const { list, at, isPaused, turn, close, showLarge } = useListenStore()
  const { x, base, width, isSwiping, setWidth, touches } = useLineTouches(now.key)
  const shown = isSwiping ? [at - 1, at, at + 1] : [at]
  return (
    <View
      accessibilityLabel="Listening"
      // SwipeAway.kt knows it by this name, and leaves its swipes alone.
      nativeID="own-swipes"
      collapsable={false}
      {...touches}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: LINE_HEIGHT,
        paddingLeft: 8,
        overflow: 'hidden',
        ...(isCard
          ? {
              borderWidth: 1,
              borderColor: colours.border,
              borderRadius: RADIUS.large,
              backgroundColor: colours.card,
            }
          : {
              marginHorizontal: 16,
              marginBottom: 8,
              borderRadius: RADIUS.large,
              backgroundColor: raised,
            }),
      }}
    >
      <Pressable
        radius={RADIUS.medium}
        accessibilityRole="button"
        accessibilityLabel={`Show player: ${now.title}`}
        onPress={() => showLarge(true)}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={{ flex: 1, height: 48, overflow: 'hidden' }}
      >
        <Animated.View style={[FILL, { transform: [{ translateX: x }] }]}>
          {shown.map((index) => {
            const one = list?.[index]
            return (
              one && (
                <Sound
                  key={one.key}
                  one={one}
                  isNow={index === at}
                  left={(index - base) * width}
                  width={width}
                />
              )
            )
          })}
        </Animated.View>
      </Pressable>
      <IconButton
        name={isPaused ? 'play' : 'pause'}
        label={isPaused ? 'Play' : 'Pause'}
        onPress={turn}
      />
      <IconButton name="close" label="Stop listening" onPress={close} />
      <PlaceInSound />
    </View>
  )
}

/** At the lower edge. Nobody can press it, and the large view says the same in words. */
function PlaceInSound() {
  const { primary, track } = useColours()
  const share = useListenStore(({ seconds, all }) => (all > 0 ? Math.min(seconds / all, 1) : 0))
  return (
    <View
      testID="place-in-sound"
      pointerEvents="none"
      style={{
        ...{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
        backgroundColor: track,
      }}
    >
      <View style={{ width: `${share * 100}%`, height: 3, backgroundColor: primary }} />
    </View>
  )
}

interface SoundProps {
  one: Watched
  isNow: boolean
  left: number
  /** Zero before it was measured. */
  width: number
}
/** The picture and the title. The ones before and after stand beside it while a finger swipes. */
function Sound({ one, isNow, left, width }: SoundProps) {
  const isCovered = use(IsCovered)
  const [view, setView] = useState<ShownView | null>(null)
  useLayoutEffect(
    () => (isNow && !isCovered ? seePicture(view) : undefined),
    [isNow, isCovered, view],
  )
  // It has become the large one meanwhile.
  const isAway = usePlayerWay(({ state, from }) => state !== 'closed' && from !== null)
  return (
    <View
      importantForAccessibility={isNow ? 'auto' : 'no-hide-descendants'}
      style={{
        ...{ position: 'absolute', top: 0, bottom: 0, left, width: width || '100%' },
        ...{ flexDirection: 'row', alignItems: 'center', gap: 10 },
      }}
    >
      <View
        ref={setView}
        collapsable={false}
        style={{ width: 64, opacity: isNow && isAway ? 0 : 1 }}
      >
        <SavedPicture videoId={one.item.videoId} isSmall style={{ borderRadius: RADIUS.medium }} />
      </View>
      <Text isBold numberOfLines={1} style={{ flex: 1 }}>
        {one.title}
      </Text>
    </View>
  )
}

interface Finger {
  x: number
  y: number
  isUp: boolean
  /** Letting go would count. */
  isPast: boolean
  speed: FingerSpeed
  /** So far aside the line was when it was touched. Null until Android has told it of one that still moved. */
  from: number | null
}
/** Where the line goes by itself. */
interface Goal {
  to: number
  end?: (() => void) | undefined
}

/** Pulling the line up opens the large view, and swiping it goes to the next one or to the one before. */
function useLineTouches(key: string) {
  const { list, at } = useListenStore()
  // The line moves past all of them, so nothing jumps when the next one has begun.
  const [base] = useState(at)
  const [x] = useState(() => new Animated.Value(0))
  const [width, setWidth] = useState(0)
  const [isSwiping, setIsSwiping] = useState(false)
  const finger = useRef<Finger | null>(null)
  const goal = useRef<Goal | null>(null)
  const late = useRef<ReturnType<typeof setTimeout>>(undefined)
  const rest = (base - at) * width
  useLayoutEffect(() => {
    clearTimeout(late.current)
    if (!finger.current) x.setValue(rest)
  }, [x, rest, key])
  useEffect(() => () => clearTimeout(late.current), [])

  const glideTo = (now: Goal, speed = 0) => {
    goal.current = now
    const arrive = () => {
      // A finger has caught it, or it has another goal.
      if (goal.current !== now) return
      goal.current = null
      now.end?.()
    }
    if (hasMotion())
      return Animated.spring(x, { toValue: now.to, ...springing('page', speed) }).start(arrive)
    x.setValue(now.to)
    arrive()
  }
  const hasOther = (side: number) => Boolean(list?.[side < 0 ? at + 1 : at - 1])
  /** What still moves stops under the finger, and goes along with it. */
  const catchLine = (now: Finger) => {
    goal.current = null
    x.stopAnimation((place) => {
      const side = place - rest
      now.from = hasOther(side) ? side : side * GIVES_LESS
    })
  }
  const wayOf = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent, start: Finger) => ({
    side: pageX - start.x + (start.from ?? 0),
    up: start.y - pageY,
  })
  const isFar = (side: number) => hasOther(side) && Math.abs(side) > PULL.far * width
  /** True once letting go would go to another one. */
  const swipe = (side: number): boolean => {
    const gives = Math.sign(side) * Math.min(Math.abs(side) / GIVES_LESS, GIVES)
    x.setValue(rest + (hasOther(side) ? side : gives))
    return isFar(side)
  }
  const move = (event: GestureResponderEvent) => {
    const now = finger.current
    if (!now) return
    now.speed.add(event)
    if (now.from === null) return
    const { side, up } = wayOf(event, now)
    const isPast = now.isUp ? pullUp(Math.max(up, 0)) : swipe(side)
    if (isPast && !now.isPast) engine.feel('pass')
    now.isPast = isPast
  }
  const end = (event: GestureResponderEvent, counts: boolean) => {
    const now = finger.current
    finger.current = null
    if (!now) return
    const { side, up } = wayOf(event, now)
    now.speed.add(event)
    const { x: aside, y: down } = now.speed.get()
    /** To where the finger went at all. */
    const speed = now.isUp ? -down : aside * Math.sign(side)
    const isPast = now.isPast || (!now.isUp && isFar(side))
    const isEnough = counts && (speed > PULL.fast || (isPast && speed > -PULL.fast))
    if (now.isUp) return letGo(isEnough && up > 0, speed)
    if (!isEnough || !hasOther(side)) {
      const back = { to: rest, end: () => setIsSwiping(false) }
      return glideTo(back, hasOther(side) ? aside : aside / GIVES_LESS)
    }
    const other = side < 0 ? at + 1 : at - 1
    const show = () => {
      useListenStore.getState().show(other)
      late.current = setTimeout(() => glideTo({ to: rest }), LATE_MS)
    }
    glideTo({ to: (base - other) * width, end: show }, aside)
  }
  const touches = {
    onStartShouldSetResponderCapture: ({ nativeEvent }: GestureResponderEvent) => {
      const { pageX, pageY } = nativeEvent
      const isMoving = goal.current !== null
      const now = {
        isUp: false,
        isPast: false,
        speed: new FingerSpeed(),
        from: isMoving ? null : 0,
      }
      finger.current = { x: pageX, y: pageY, ...now }
      if (isMoving) catchLine(finger.current)
      return isMoving
    },
    onMoveShouldSetResponderCapture: (event: GestureResponderEvent) => {
      const start = finger.current
      if (!start || event.nativeEvent.touches.length > 1) return false
      const { side, up } = wayOf(event, start)
      start.isUp = up > Math.abs(side)
      return Math.max(Math.abs(side), up) > SLOP && -up <= Math.abs(side)
    },
    onResponderGrant: () => {
      if (finger.current && !finger.current.isUp) setIsSwiping(true)
      // Then nothing of Android takes the finger.
      return true
    },
    onResponderMove: move,
    onResponderRelease: (event: GestureResponderEvent) => end(event, true),
    onResponderTerminationRequest: () => false,
    onResponderTerminate: (event: GestureResponderEvent) => end(event, false),
  }
  return { x, base, width, isSwiping, setWidth, touches }
}
