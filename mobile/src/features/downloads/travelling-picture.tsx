import {
  isFree,
  journeysOf,
  useMoment,
  type Moment,
  type Stop,
  type StopKind,
} from '@shared/ui/downloads/journeys'
import { Component, createRef, use, useEffect, useLayoutEffect, useState } from 'react'
import { Animated, Image, View } from 'react-native'
import { create } from 'zustand'
import { hasMotion, timing } from '../../ui/motion'
import { IsCovered } from '../../ui/moving-page'
import { FILL } from '../../ui/picture'
import { boxOf, type Box, type ShownView } from '../saved/picture-places'

/** The frame of a picture that can go to another place with its video. */
class Place {
  shown: ShownView | null = null
  readonly view = (shown: ShownView | null) => void (this.shown = shown)
  /** Null until it is loaded, and without one. */
  address: string | null = null
  readonly hear = (address: string | null) => void (this.address = address)
}
const places = new Map<Place, { videoId: string; kind: StopKind }>()

interface Journey {
  id: number
  place: Place
  address: string
  from: Box
  to: Box
}
const useJourneys = create<{ journeys: Journey[] }>(() => ({ journeys: [] }))

/**
 * For a frame from which a picture goes on, or in which it lands. Then it is empty until the picture is there.
 * SavedPicture tells the place what it shows, and others give the address.
 */
export function useTravelPlace(videoId: string, kind: StopKind, address?: string | null) {
  const [place] = useState(() => new Place())
  const isCovered = use(IsCovered)
  useLayoutEffect(() => {
    if (isCovered) return
    places.set(place, { videoId, kind })
    return () => void places.delete(place)
  }, [place, videoId, kind, isCovered])
  useLayoutEffect(() => {
    if (address !== undefined) place.hear(address)
  }, [place, address])
  const isEmpty = useJourneys(({ journeys }) => journeys.some((one) => one.place === place))
  return { place, view: place.view, opacity: isEmpty ? 0 : 1 }
}

interface Shown extends Stop {
  key: Place
  box: Box | null
  address: string | null
}
const shownNow = (): Shown[] =>
  [...places].map(([key, stop]) => ({
    ...{ key, ...stop },
    ...{ box: boxOf(key.shown), address: key.address },
  }))

/** Within so many pictures of the screen, the page that was opened has come into view. */
const TRIES = 8
let count = 0

/** The page may first have to come into view. Where nothing is seen, nothing moves. */
function travel(
  { from, to }: { from: Shown; to: Shown },
  room: () => Box | null,
  left = TRIES,
): void {
  const own = room()
  const box = boxOf(to.key.shown)
  const { address } = from
  if (!own || !box || !address || !isInView(from.box, own)) return
  if (!isInView(box, own)) {
    if (left > 0) requestAnimationFrame(() => travel({ from, to }, room, left - 1))
    return
  }
  const inRoom = ({ x, y, ...size }: Box) => ({ x: x - own.x, y: y - own.y, ...size })
  const journey = { id: count++, place: to.key, address, from: inRoom(from.box), to: inRoom(box) }
  useJourneys.setState(({ journeys }) => ({
    // It may go on before it has landed.
    journeys: [...journeys.filter(({ place }) => place !== to.key && place !== from.key), journey],
  }))
}
const isInView = (box: Box | null, room: Box): box is Box =>
  box !== null &&
  box.height > 0 &&
  box.x < room.x + room.width &&
  box.x + box.width > room.x &&
  box.y < room.y + room.height &&
  box.y + box.height > room.y

class Travels extends Component<Moment & { room: () => Box | null }> {
  /** React asks for it just before it changes the page. */
  override getSnapshotBeforeUpdate(): Shown[] | null {
    return hasMotion() ? shownNow() : null
  }

  override componentDidUpdate(last: Moment, _: unknown, before: Shown[] | null) {
    if (!before || !isFree(this.props)) return
    const wasAdded = this.props.added !== null && this.props.added !== last.added
    for (const journey of journeysOf(before, shownNow(), wasAdded)) travel(journey, this.props.room)
  }

  override render() {
    return null
  }
}

/** Lets people follow a video from its panel to Downloading, and on to what it became. Lies above the pages. */
export function TravellingPicture() {
  const [view] = useState(() => createRef<ShownView>())
  const [room] = useState(() => () => boxOf(view.current))
  const journeys = useJourneys((state) => state.journeys)
  return (
    <View
      ref={view}
      collapsable={false}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={FILL}
    >
      <Travels {...useMoment()} room={room} />
      {journeys.map((journey) => (
        <Travelling key={journey.id} journey={journey} />
      ))}
    </View>
  )
}

function Travelling({ journey }: { journey: Journey }) {
  const { id, address, from, to } = journey
  const [progress] = useState(() => new Animated.Value(0))
  useEffect(() => {
    const end = () =>
      useJourneys.setState(({ journeys }) => ({
        journeys: journeys.filter((one) => one.id !== id),
      }))
    const moves = Animated.timing(progress, { toValue: 1, ...timing('long', 'moves') })
    moves.start(end)
    return () => moves.stop()
  }, [progress, id])
  const between = (start: number, end: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] })
  return (
    <Animated.View
      testID="travelling"
      style={{
        position: 'absolute',
        left: to.x,
        top: to.y,
        width: to.width,
        height: to.height,
        transform: [
          { translateX: between(from.x + from.width / 2 - to.x - to.width / 2, 0) },
          { translateY: between(from.y + from.height / 2 - to.y - to.height / 2, 0) },
          { scale: between(from.width / to.width, 1) },
        ],
      }}
    >
      <Image source={{ uri: address }} resizeMode="cover" fadeDuration={0} style={FILL} />
    </Animated.View>
  )
}
