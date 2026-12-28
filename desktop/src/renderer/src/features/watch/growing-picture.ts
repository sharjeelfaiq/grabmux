import { Component } from 'react'
import type { Page } from '@shared/ui/app/app-store'
import { useWatchStore } from '@shared/ui/watch/watch-store'
import { hasMotion, timing } from '@/lib/motion'

// The page changes at once and can be used from that moment. What is seen of the change is only a copy of the
// picture and the page that has gone, and nothing can press or read them.

interface Before {
  main: HTMLElement
  place: DOMRect
  scrolled: number
  /** The picture in the list, or the one that was still on its way. */
  from: DOMRect | null
  address: string | null
  /** How much of the page had already become black, when it is left in the middle of opening. */
  black: number
}

const pageNow = () => document.querySelector('main')
const lastWatched = () => useWatchStore.getState().last

/** The place of this saved video, if a part of it is in view. A list that has just come has no pictures yet. */
function placeIn(room: Element | null | undefined, id: number | null) {
  const frame = room?.querySelector<HTMLElement>(`[data-saved="${id}"]`)
  if (!frame) return null
  const place = frame.getBoundingClientRect()
  const isInView = place.height > 0 && place.bottom > 0 && place.top < innerHeight
  return isInView ? { frame, place } : null
}

/** In the middle of the page and as large as it can be there, in the shape of the picture. */
function wholeIn(page: DOMRect, { width, height }: DOMRect): DOMRect {
  const scale = Math.min(page.width / width, page.height / height)
  const [wide, high] = [width * scale, height * scale]
  const [left, top] = [(page.width - wide) / 2, (page.height - high) / 2]
  return new DOMRect(page.left + left, page.top + top, wide, high)
}

/** A copy of the picture in the shape that it has in the list. */
function copyOf(address: string, page: DOMRect, place: DOMRect): HTMLImageElement {
  const copy = new Image()
  copy.dataset['grows'] = ''
  copy.decoding = 'sync'
  copy.src = address
  Object.assign(copy.style, {
    left: `${place.left - page.left}px`,
    top: `${place.top - page.top}px`,
    width: `${place.width}px`,
    height: `${place.height}px`,
  })
  return copy
}

/** Shows something at one place as if it were at another one. Its shape is the same in both. */
const shownAt = (shown: DOMRect, own: DOMRect) =>
  `translate(${shown.left - own.left}px, ${shown.top - own.top}px) scale(${shown.width / own.width})`

/** The page that has gone, as it was. */
function goneOf({ main, place }: Before): HTMLElement {
  const gone = document.createElement('div')
  gone.className = 'gone'
  gone.inert = true
  gone.ariaHidden = 'true'
  gone.style.height = `${place.height}px`
  gone.append(main)
  return gone
}

/** The list becomes black, and its picture grows to the place of the video. */
function open(before: Before): void {
  const main = pageNow()
  const room = main?.querySelector('[data-grow]')
  if (!main || !room) return
  const stage = main.getBoundingClientRect()
  // The video stays behind it until the picture has arrived.
  const dark = document.createElement('div')
  dark.className = 'dark-stage'
  const gone = goneOf(before)
  room.append(dark, gone)
  before.main.scrollTop = before.scrolled
  const grown = [
    gone.animate([{}, { opacity: 0 }], { ...timing('long', 'moves'), fill: 'forwards' }),
  ]
  for (let one = room.nextElementSibling; one; one = one.nextElementSibling)
    one.animate([{ opacity: 0 }, {}], timing('long', 'moves'))
  const { from, address } = before
  let copy: HTMLElement | null = null
  if (from && address) {
    const whole = wholeIn(stage, from)
    copy = copyOf(address, stage, whole)
    room.append(copy)
    const way = [{ transform: shownAt(from, whole) }, { transform: 'none' }]
    grown.push(copy.animate(way, timing('long', 'moves')))
  }

  const { at } = useWatchStore.getState()
  const end = () => {
    stop()
    room.replaceChildren()
  }
  // What belongs to this video goes at once when the user goes on to another one.
  const stop = useWatchStore.subscribe((now) => {
    if (!now.list) stop()
    else if (now.at !== at) end()
  })
  const fade = () => {
    gone.remove()
    if (copy) dark.remove()
    void (copy ?? dark).animate([{}, { opacity: 0 }], timing('short')).finished.then(end, end)
  }
  void Promise.all([...grown.map((one) => one.finished), firstPicture(main)]).then(fade, end)
}

/** Waits until the video or the photo can be seen. */
function firstPicture(main: HTMLElement): Promise<unknown> {
  const shown = main.querySelector<HTMLVideoElement | HTMLImageElement>('[data-shown]')
  if (!shown) return Promise.resolve()
  const isVideo = shown instanceof HTMLVideoElement
  if (isVideo ? shown.readyState >= shown.HAVE_CURRENT_DATA : shown.complete)
    return Promise.resolve()
  return new Promise((resolve) => {
    for (const name of ['loadeddata', 'load', 'error'])
      shown.addEventListener(name, resolve, { once: true })
  })
}

/** The other way: the black page goes, and the picture shrinks to its place in the list. */
function close(before: Before): void {
  const { main, place, address, black } = before
  for (const video of main.querySelectorAll('video')) video.pause()
  main.querySelector('[data-grow]')?.replaceChildren()
  const ground = document.createElement('div')
  ground.className = 'closing'
  ground.inert = true
  ground.ariaHidden = 'true'
  // Above everything, like a panel that leaves.
  ground.popover = 'manual'
  Object.assign(ground.style, { top: `${place.top}px`, left: `${place.left}px` })
  Object.assign(ground.style, { width: `${place.width}px`, height: `${place.height}px` })
  const gone = goneOf(before)
  ground.append(gone)
  document.body.append(ground)
  ground.showPopover()
  const fades = gone.animate([{ opacity: black }, { opacity: 0 }], {
    ...timing('long', 'moves'),
    fill: 'forwards',
  })
  const end = () => ground.remove()
  void fades.finished.then(end, end)
  const own = placeIn(pageNow(), lastWatched())
  if (!own || !address) return
  const copy = copyOf(address, place, own.place)
  ground.append(copy)
  const start = before.from ?? wholeIn(place, own.place)
  copy.animate(
    [{ transform: shownAt(start, own.place) }, { transform: 'none' }],
    timing('long', 'moves'),
  )
  // It comes in place of the video, unless it was still there.
  if (!before.from) copy.animate([{ opacity: 0 }, {}], timing('fade'))
  own.frame.animate([{ opacity: 0 }, { opacity: 0 }], timing('long'))
}

/** The user finds the video that they watched last, also after they went on to others. */
function scrollToLast(): void {
  const main = pageNow()
  const frame = main?.querySelector(`[data-saved="${lastWatched()}"]`)
  if (!main || !frame) return
  const [page, place] = [main.getBoundingClientRect(), frame.getBoundingClientRect()]
  if (place.top < page.top || place.bottom > page.bottom) frame.scrollIntoView({ block: 'center' })
}

/** Lets the picture of a saved video grow into the page Watch, and shrink back. Draws nothing itself. */
export class GrowingPicture extends Component<{ page: Page }> {
  /** React asks for it just before it changes the page. */
  override getSnapshotBeforeUpdate({ page: last }: { page: Page }): Before | null {
    const { page } = this.props
    const main = pageNow()
    if (page === last || (page !== 'watch' && last !== 'watch') || !main || !hasMotion())
      return null
    document.querySelector('.closing')?.remove()
    const seen = { main, place: main.getBoundingClientRect(), scrolled: main.scrollTop }
    if (page === 'watch') {
      const id = lastWatched()
      // It may stand in the field for links and words, which lies above the page.
      const own = placeIn(document.activeElement, id) ?? placeIn(main, id)
      const address = own?.frame.querySelector('img')?.src ?? null
      own?.frame.style.setProperty('visibility', 'hidden')
      return { ...seen, from: own?.place ?? null, address, black: 1 }
    }
    const copy = main.querySelector<HTMLImageElement>('[data-grows]')
    const gone = main.querySelector('.gone')
    return {
      ...seen,
      from: copy?.getBoundingClientRect() ?? null,
      address: main.dataset['picture'] ?? null,
      black: gone ? 1 - Number(getComputedStyle(gone).opacity) : 1,
    }
  }

  override componentDidUpdate({ page: last }: { page: Page }, _: unknown, before: Before | null) {
    const { page } = this.props
    if (last === 'watch' && page !== 'watch') scrollToLast()
    if (!before) return
    if (page === 'watch') open(before)
    else close(before)
  }

  override render() {
    return null
  }
}
