import { useListenStore } from '@shared/ui/listen/listen-store'
import { Animated } from 'react-native'
import { create } from 'zustand'
import { hasMotion, PULL, timing } from '../../ui/motion'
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
    goTo(end)
    if (end === 1) usePlayerWay.setState({ state: 'open' })
    else usePlayerWay.setState(CLOSED)
  }
  if (!hasMotion() || now === end) return arrive()
  // On the way, only Android knows how far it is.
  now = Number.NaN
  Animated.timing(way, { toValue: end, ...timing('long', 'comes') }).start(
    ({ finished }) => finished && arrive(),
  )
}

/** A finger has pulled the line up by so many dp. True once letting go would open the large view. */
export function pullUp(by: number): boolean {
  if (usePlayerWay.getState().state === 'closed') begin()
  if (height > 0) goTo(by / height)
  return now > PULL.far
}
export function letGo(opens: boolean): void {
  if (opens) useListenStore.getState().showLarge(true)
  else glide(0)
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
