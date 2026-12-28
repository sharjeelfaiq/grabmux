// What moves is only a copy of a picture, above the page, which can be used meanwhile. It is never stretched.

/** A copy of the picture as it lies at this place, inside something that begins here. */
export function copyOf(address: string, begin: DOMRect, place: DOMRect): HTMLImageElement {
  const copy = new Image()
  copy.dataset['grows'] = ''
  copy.decoding = 'sync'
  copy.referrerPolicy = 'no-referrer'
  copy.src = address
  Object.assign(copy.style, {
    left: `${place.left - begin.left}px`,
    top: `${place.top - begin.top}px`,
    width: `${place.width}px`,
    height: `${place.height}px`,
  })
  return copy
}

/** Shows something at one place as if it were at another one, as wide and with the same middle. */
export function shownAt(shown: DOMRect, own: DOMRect): string {
  const scale = shown.width / own.width
  const top = shown.top + (shown.height - own.height * scale) / 2
  return `translate(${shown.left - own.left}px, ${top - own.top}px) scale(${scale})`
}

/** Lies above everything, also above a panel that leaves. Nothing can press or read it. */
export function groundAt({ left, top, width, height }: DOMRect): HTMLElement {
  const ground = document.createElement('div')
  ground.className = 'closing'
  ground.inert = true
  ground.ariaHidden = 'true'
  ground.popover = 'manual'
  Object.assign(ground.style, { top: `${top}px`, left: `${left}px` })
  Object.assign(ground.style, { width: `${width}px`, height: `${height}px` })
  return ground
}
