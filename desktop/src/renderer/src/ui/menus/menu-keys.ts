/** What the keys go through. Of choices that belong together it is the chosen one, as with Tab. */
const STOPS = 'button:enabled, input:enabled:not([type=radio]), input[type=radio]:checked'
export const linesOf = (menu: Element) => [...menu.querySelectorAll<HTMLElement>(STOPS)]

type Press = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'preventDefault'>

/** Up, Down, Home, End and the first letter of a line go to a line. After the last one comes the first. */
export function moveByKey(press: Press, lines: readonly HTMLElement[]): void {
  const { key, ctrlKey, altKey, metaKey } = press
  if (ctrlKey || altKey || metaKey || lines.length === 0) return
  const now = lines.indexOf(document.activeElement as HTMLElement)
  const next = {
    ArrowDown: () => now + 1,
    // From the button of the menu it is the last one.
    ArrowUp: () => (now < 0 ? -1 : now - 1),
    Home: () => 0,
    End: () => -1,
  }[key]
  const place = next ? next() : placeOfLetter(key, lines, now)
  if (place === undefined) return
  press.preventDefault()
  lines.at(place % lines.length)?.focus()
}

/** The next line that begins like this. Several with the same letter are reached one after the other. */
function placeOfLetter(key: string, lines: readonly HTMLElement[], now: number) {
  if (key.length !== 1 || key === ' ') return undefined
  const letter = key.toLowerCase()
  const places = lines.flatMap((line, place) =>
    line.textContent.trim().toLowerCase().startsWith(letter) ? place : [],
  )
  return places.find((place) => place > now) ?? places[0]
}

export const isMenuOpen = (id: string) =>
  document.getElementById(id)?.matches(':popover-open') === true

/** Opens the menu, if it is not open, and goes to its first or its last line. */
export function enterMenu(id: string, source: HTMLElement, place: 0 | -1): void {
  const menu = document.getElementById(id)
  if (!isMenuOpen(id)) menu?.showPopover({ source })
  if (menu) linesOf(menu).at(place)?.focus()
}
