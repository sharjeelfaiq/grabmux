import {
  canMove,
  keyOf,
  moveRow,
  roomFor,
  targetOf,
  type Room,
  type Row,
} from '@shared/ui/queue/order'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  View,
} from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { RADIUS, useRaised } from '../../ui/colours'
import { FingerSpeed, hasMotion, keepStill, springing } from '../../ui/motion'
import { Pressable } from '../../ui/pressable'
import { scrollAtEdge, setDragging, STEP_MS, useDragPage } from '../saved/drag-page'
import { boxOf, type ShownView } from '../saved/picture-places'

/** What the finger does. It changes all the time, and only its rows know. */
interface Finger {
  key: string
  y: number
  /** From the upper edge of the row to the finger. */
  grip: number
  scrolled: number
  speed: FingerSpeed
  room: Room | null
}
/** What the list looks like meanwhile. */
interface Held<R> {
  key: string
  /** How far each row is from its slot. Another drag has others, so nothing of this one is left. */
  offsets: Map<string, Animated.Value>
  /** The rows as they were when it was let go, until all of them lie in their places. */
  dropped: R[] | null
}
const offsetOf = ({ offsets }: Pick<Held<Row>, 'offsets'>, key: string): Animated.Value => {
  const offset = offsets.get(key) ?? new Animated.Value(0)
  offsets.set(key, offset)
  return offset
}
/**
 * Not with the native driver: the page takes the offsets away in the same step in which it draws the new order.
 * Otherwise the rows would be seen in wrong places for a moment.
 */
function glide(offset: Animated.Value, toValue: number, speed = 0): Promise<void> {
  if (!hasMotion()) return Promise.resolve(offset.setValue(toValue))
  const own = { toValue, useNativeDriver: false }
  return new Promise((done) =>
    Animated.spring(offset, { ...springing('page', speed), ...own }).start(() => done()),
  )
}

/** Holding a waiting row picks it up, and it follows the finger. The others make room. */
export function useReorder<R extends Row>(all: readonly R[], count: number) {
  const page = useDragPage()
  const list = useRef<ShownView>(null)
  const finger = useRef<Finger | null>(null)
  const [slots] = useState(() => new Map<string, { top: number; height: number }>())
  const [held, setHeld] = useState<Held<R> | null>(null)
  const rows = held?.dropped ?? all.slice(0, count)

  /** Says how fast the finger was. */
  const letGo = () => {
    const speed = finger.current?.speed.get().y
    finger.current = null
    setDragging(false)
    return speed
  }
  /** Puts it where it was. */
  const putBack = async () => {
    if (!held || !finger.current) return
    const speed = letGo()
    await Promise.all(
      [...held.offsets].map(([key, offset]) => glide(offset, 0, key === held.key ? speed : 0)),
    )
    setHeld((now) => (now === held ? null : now))
  }
  const follow = (held: Held<R>) => {
    const now = finger.current
    const own = boxOf(list.current)
    const places = rows.flatMap((row) => {
      const slot = slots.get(keyOf(row))
      return slot ? [{ key: keyOf(row), ...slot }] : []
    })
    const slot = places.find(({ key }) => key === held.key)
    if (!now || !own || !slot) return
    const room = roomFor(places, rows, held.key, now.y - now.grip - own.y - slot.top)
    offsetOf(held, held.key).setValue(room.by)
    const before = now.room?.shifts
    // The hand feels each place that it passes.
    if (now.room && now.room.at !== room.at) engine.feel('step')
    now.room = room
    for (const { key } of places) {
      const shift = room.shifts.get(key) ?? 0
      if (key !== held.key && shift !== (before?.get(key) ?? 0))
        void glide(offsetOf(held, key), shift)
    }
  }
  const step = useEffectEvent(() => {
    const own = boxOf(list.current)
    if (!held || !finger.current || !own) return
    if (page) scrollAtEdge(page, own.y, finger.current)
    follow(held)
  })
  const putDown = async () => {
    const now = finger.current
    if (!held || !now) return
    const row = rows.find((row) => keyOf(row) === held.key)
    const to = now.room && targetOf(all, held.key, now.room.at)
    if (!row || !now.room || to === undefined || to === null) return putBack()
    const speed = letGo()
    setHeld({ ...held, dropped: rows })
    keepStill(true)
    const [place] = await Promise.all([
      moveRow(row, to),
      glide(offsetOf(held, held.key), now.room.lands, speed),
    ])
    setHeld(null)
    keepStill(false)
    if (place) AccessibilityInfo.announceForAccessibility(place)
  }

  // Back and a video that has started meanwhile end it. Everything else that changes, it survives.
  const isHeld = held !== null && held.dropped === null
  const isGone = isHeld && !rows.some((row) => keyOf(row) === held.key && canMove(row))
  const giveUp = useEffectEvent(() => void putBack())
  useEffect(() => {
    if (isGone) giveUp()
  }, [isGone])
  useEffect(() => {
    if (!isHeld) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      giveUp()
      return true
    })
    const timer = setInterval(() => step(), STEP_MS)
    return () => {
      back.remove()
      clearInterval(timer)
    }
  }, [isHeld])
  const order = rows.map(keyOf).join()
  useEffect(() => {
    // What came or went above the list has moved it, and not the finger.
    const own = boxOf(list.current)
    if (finger.current && own && page) finger.current.scrolled = page.place.y + own.y
  }, [order, page])
  useEffect(
    () => () => {
      setDragging(false)
      keepStill(false)
    },
    [],
  )

  const pickUp = (key: string, y: number) => {
    const own = boxOf(list.current)
    const slot = slots.get(key)
    if (held || !own || !slot) return
    engine.feel('hold')
    finger.current = {
      ...{ key, y, grip: y - own.y - slot.top, room: null },
      scrolled: (page?.place.y ?? 0) + own.y,
      speed: new FingerSpeed(),
    }
    setHeld({ key, offsets: new Map(), dropped: null })
    setDragging(true)
  }
  return {
    rows,
    list,
    touches: {
      // A second finger means something else.
      onTouchStart: ({ nativeEvent }: GestureResponderEvent) => {
        if (nativeEvent.touches.length > 1) void putBack()
      },
      onTouchMove: (event: GestureResponderEvent) => {
        if (!held || !finger.current) return
        finger.current.y = event.nativeEvent.pageY
        finger.current.speed.add(event)
        follow(held)
      },
      onTouchEnd: (event: GestureResponderEvent) => {
        finger.current?.speed.add(event)
        void putDown()
      },
      onTouchCancel: () => void putBack(),
    },
    /** What each row needs. */
    place: (row: R) => {
      const key = keyOf(row)
      return {
        offset: held && offsetOf(held, key),
        isHeld: held?.key === key,
        onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
          void slots.set(key, { top: layout.y, height: layout.height }),
        onHold: canMove(row) ? (y: number) => pickUp(key, y) : undefined,
      }
    },
  }
}

/** The ground of the row that is held, a little larger than it. So its words never mix with those below it. */
const Lifted = () => (
  <View
    testID="lifted"
    style={{
      ...{ position: 'absolute', top: -8, left: -8, right: -8, bottom: -8 },
      ...{ borderRadius: RADIUS.large, backgroundColor: useRaised() },
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
    }}
  />
)

interface MovableProps extends ReturnType<ReturnType<typeof useReorder>['place']> {
  children: ReactNode
}
/** A row that can be picked up. Its buttons keep their own presses. */
export function Movable({ offset, isHeld, onLayout, onHold, children }: MovableProps) {
  return (
    <Animated.View
      onLayout={onLayout}
      collapsable={false}
      style={[offset && { transform: [{ translateY: offset }] }, isHeld && { zIndex: 1 }]}
    >
      {isHeld && <Lifted />}
      <Pressable
        // The row itself is lifted.
        isQuiet
        accessible={false}
        focusable={false}
        onLongPress={onHold && (({ nativeEvent }) => onHold(nativeEvent.pageY))}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
}
