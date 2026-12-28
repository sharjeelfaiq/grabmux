import {
  isFree,
  journeysOf,
  useMoment,
  type Moment,
  type Stop,
  type StopKind,
} from '@shared/ui/downloads/journeys'
import { Component } from 'react'
import { hasMotion, timing } from '@/lib/motion'
import { copyOf, groundAt, shownAt } from '@/lib/picture-copy'

interface Shown extends Stop {
  key: HTMLElement
  place: DOMRect
  /** Null until it is loaded, and without one. */
  picture: { address: string; fit: string } | null
}

/** The copies that have not landed yet, by their new frame. A video can go on before that. */
const onWay = new Map<HTMLElement, HTMLElement>()

/** The pictures on the page that can go to another place. Those of a panel that leaves are gone already. */
const shownNow = (): Shown[] =>
  [...document.querySelectorAll<HTMLElement>('[data-travels]')]
    .filter((frame) => !frame.closest('[inert]'))
    .map((key) => ({
      key,
      videoId: key.dataset['travels']!,
      kind: key.dataset['stop'] as StopKind,
      place: (onWay.get(key) ?? key).getBoundingClientRect(),
      picture: pictureIn(key),
    }))

function pictureIn(frame: HTMLElement): Shown['picture'] {
  const image = frame.querySelector('img')
  if (!image?.complete || !image.naturalWidth) return null
  return { address: image.currentSrc, fit: getComputedStyle(image).objectFit }
}

/** Where it will be once everything around it has come to rest. */
function restOf(frame: HTMLElement): DOMRect {
  const around = document.getAnimations().flatMap((motion) => {
    const { effect, currentTime } = motion
    const moves = effect instanceof KeyframeEffect && effect.target?.contains(frame)
    return moves ? [{ motion, currentTime, end: effect.getComputedTiming().endTime ?? null }] : []
  })
  for (const { motion, end } of around) motion.currentTime = end
  const place = frame.getBoundingClientRect()
  for (const { motion, currentTime } of around) motion.currentTime = currentTime
  return place
}

const isInView = ({ top, bottom, height }: DOMRect, above = 0) =>
  height > 0 && bottom > above && top < innerHeight

/** The picture leaves its old frame and lands in the new one. */
function travel(from: Shown, frame: HTMLElement): void {
  const page = document.querySelector('main')?.getBoundingClientRect()
  const place = restOf(frame)
  if (!from.picture || !isInView(from.place) || !isInView(place, page?.top)) return
  onWay.get(from.key)?.parentElement?.remove()
  const ground = groundAt(new DOMRect())
  const copy = copyOf(from.picture.address, new DOMRect(), place)
  copy.style.objectFit = from.picture.fit
  copy.style.borderRadius = getComputedStyle(frame).borderRadius
  ground.append(copy)
  // What opens last lies on top, and the panel that leaves opens in this way too, see lib/leaving.ts.
  queueMicrotask(() => {
    document.body.append(ground)
    ground.showPopover()
  })
  onWay.set(frame, copy)
  // It may still be seen in a panel that leaves.
  if (!from.key.isConnected) from.key.style.visibility = 'hidden'
  frame.animate([{ opacity: 0 }, { opacity: 0 }], timing('long'))
  const way = [{ transform: shownAt(from.place, place) }, { transform: 'none' }]
  const end = () => {
    ground.remove()
    if (onWay.get(frame) === copy) onWay.delete(frame)
  }
  const land = () => copy.animate([{}, { opacity: 0 }], timing('fade')).finished.then(end, end)
  void copy.animate(way, timing('long', 'moves')).finished.then(land, end)
}

class Travels extends Component<Moment> {
  /** React asks for it just before it changes the page. */
  override getSnapshotBeforeUpdate(): Shown[] | null {
    return hasMotion() ? shownNow() : null
  }

  override componentDidUpdate(last: Moment, _: unknown, before: Shown[] | null) {
    // A panel that leaves is only a picture.
    const isCovered = document.querySelector('dialog[open]:not(.leaving *)') !== null
    if (!before || !isFree(this.props) || isCovered) return
    const wasAdded = this.props.added !== null && this.props.added !== last.added
    for (const { from, to } of journeysOf(before, shownNow(), wasAdded)) travel(from, to.key)
  }

  override render() {
    return null
  }
}

/** Lets people follow a video from its panel to Downloading, and on to what it became. Draws nothing itself. */
export const TravellingPicture = () => <Travels {...useMoment()} />
