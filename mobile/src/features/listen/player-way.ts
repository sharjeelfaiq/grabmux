import { useListenStore } from '@shared/ui/listen/listen-store'
import { Animated, type GestureResponderEvent, type GestureResponderHandlers } from 'react-native'
import { create } from 'zustand'
import { FingerSpeed, hasMotion, PULL, springing } from '../../ui/motion'
import { boxOf, type Box, type ShownView } from '../saved/picture-places'

/** How far the large view of the player is open: 0 while there is only the line, and 1 when it is at its place. */
export const way = new Animated.Value(0)

interface PlayerWay {
  /** "moving" is under a finger too, and on the way back. */
  state: 'closed' | 'moving' | 'open'
  /** A finger pulls the open view down. */
  isPulled: boolean
  /** The picture of the line in the window. The large one grows from there and goes back to it. */
  from: Box | null
}
const CLOSED: PlayerWay = { state: 'closed', isPulled: false, from: null }
export const usePlayerWay = create<PlayerWay>(() => CLOSED)

/** The picture of the line that is in view. */
let picture: ShownView | null = null
export function seePicture(view: ShownView | null): () => void {
  picture = view
  return () => {
    if (picture === view) picture = null
  }
}
/** Of the large view, in dp. Zero until it was drawn. */
let height = 0
let now = 0
let isWanted = false
/** How fast the finger was that let go, in heights of the view in a second. */
let thrown = 0
/** Whether Android moves it now, and no finger. */
let isGliding = false

const goTo = (share: number) => {
  now = Math.min(Math.max(share, 0), 1)
  way.setValue(now)
}
const begin = () => {
  if (usePlayerWay.getState().state === 'closed') {
    height = 0
    goTo(0)
  }
  usePlayerWay.setState({ state: 'moving', isPulled: false, from: boxOf(picture) })
}
function glide(end: 0 | 1): void {
  const arrive = () => {
    isGliding = false
    goTo(end)
    if (end === 1) usePlayerWay.setState({ state: 'open' })
    else usePlayerWay.setState(CLOSED)
  }
  if (!hasMotion() || now === end) return arrive()
  // On the way, only Android knows how far it is.
  now = Number.NaN
  isGliding = true
  Animated.spring(way, { toValue: end, ...springing('page', thrown) }).start(
    ({ finished }) => finished && arrive(),
  )
}

/** A finger has pulled the line up by so many dp. True once letting go would open the large view. */
export function pullUp(by: number): boolean {
  if (usePlayerWay.getState().state === 'closed') begin()
  if (height > 0) goTo(by / height)
  return now > PULL.far
}
/** Upwards with so many dp in a second. */
export function letGo(opens: boolean, speed: number): void {
  const { isLarge, showLarge } = useListenStore.getState()
  thrown = height > 0 ? speed / height : 0
  if (isLarge === opens) glide(opens ? 1 : 0)
  else showLarge(opens)
  thrown = 0
}

/** A finger on the large view while that still moves. "up" is how far it was open then, once Android has told it. */
let held: { y: number; up: number | null; speed: FingerSpeed } | null = null
/** What still moves stops under the finger, and goes along with it. Afterwards, SwipeAway knows the finger. */
const catchIt = ({ nativeEvent }: GestureResponderEvent): boolean => {
  if (!isGliding) return false
  isGliding = false
  const finger: typeof held = { y: nativeEvent.pageY, up: null, speed: new FingerSpeed() }
  held = finger
  way.stopAnimation((share) => {
    now = share
    finger.up = share * height
  })
  return true
}
const upOf = ({ nativeEvent }: GestureResponderEvent) =>
  held && held.up !== null ? held.up + held.y - nativeEvent.pageY : null
const end = (event: GestureResponderEvent) => {
  held?.speed.add(event)
  const speed = -(held?.speed.get().y ?? 0)
  const up = upOf(event)
  held = null
  // It was only a short touch, so it goes on.
  if (up === null) return glide(useListenStore.getState().isLarge ? 1 : 0)
  const isFar = up > (useListenStore.getState().isLarge ? 1 - PULL.far : PULL.far) * height
  letGo(speed > PULL.fast || (isFar && speed > -PULL.fast), speed)
}
export const catching: GestureResponderHandlers = {
  onStartShouldSetResponderCapture: catchIt,
  onResponderMove: (event) => {
    held?.speed.add(event)
    const up = upOf(event)
    if (up !== null) goTo(up / height)
  },
  onResponderTerminationRequest: () => false,
  onResponderRelease: end,
  onResponderTerminate: end,
}
/** Android moves the open view itself, and tells how much of it has gone. */
export function pullDown(gone: number): void {
  if (usePlayerWay.getState().state !== 'open') return
  if (!usePlayerWay.getState().isPulled) usePlayerWay.setState({ from: boxOf(picture) })
  goTo(1 - gone)
  usePlayerWay.setState({ isPulled: gone > 0 })
}
/** The large view was drawn and has this height. Only now can it come up. */
export function hearHeight(drawn: number): void {
  const isFirst = height === 0
  height = drawn
  if (isFirst && isWanted) glide(1)
}

useListenStore.subscribe(({ list, isLarge }, before) => {
  if (!list) {
    isWanted = false
    usePlayerWay.setState(CLOSED)
    return
  }
  if (isLarge === before.isLarge) return
  isWanted = isLarge
  begin()
  if (!isLarge || height > 0 || !hasMotion()) glide(isLarge ? 1 : 0)
})
