import { useEffect, useRef } from 'react'

/** So long the pointer or the keyboard rests on a button before its name appears. */
const REST_MS = 500
/** So often it looks whether its button is still there. */
const LOOK_MS = 500

/** As people call them. */
const KEYS: Partial<Record<string, string>> = {
  ArrowUp: 'Up arrow',
  ArrowDown: 'Down arrow',
  Escape: 'Esc',
  Space: 'Space bar',
}

/** What names a button that shows only an icon. Its key comes from aria-keyshortcuts. */
function wordsOf(button: HTMLElement): string {
  const name = button.dataset['tip'] ?? ''
  const key = button.getAttribute('aria-keyshortcuts')
  return key ? `${name} (${KEYS[key] ?? key})` : name
}

function tipFor(target: EventTarget | null): HTMLElement | null {
  const button = target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null
  // In a wide window some of these buttons show their name.
  const isNamed = button?.innerText.includes(button.dataset['tip'] ?? '')
  return button && !isNamed ? button : null
}

/** Shows the names of the buttons in this box. Answers how to end it. */
function watchButtons(box: HTMLElement): () => void {
  let button: HTMLElement | null = null
  let isByMouse = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const hide = () => {
    clearTimeout(timer)
    box.hidePopover()
  }
  /** It stays as long as the pointer or the keyboard rests on its button. */
  const stay = () => {
    if (button?.checkVisibility()) timer = setTimeout(stay, LOOK_MS)
    else hide()
  }
  const show = () => {
    // Its menu is open, or it is gone.
    if (!button?.isConnected || button.matches(':has(+ :popover-open)')) return
    box.textContent = wordsOf(button)
    box.showPopover({ source: button })
    stay()
  }
  const restOn = (next: HTMLElement | null, byMouse: boolean) => {
    // A mouse that is moved away does not close what the keyboard is on.
    if (next === button || (!next && byMouse !== isByMouse)) return
    hide()
    button = next
    isByMouse = byMouse
    if (button) timer = setTimeout(show, REST_MS)
  }
  const ends = new AbortController()
  const on = <K extends keyof DocumentEventMap>(
    name: K,
    act: (event: DocumentEventMap[K]) => void,
  ) => document.addEventListener(name, act, { capture: true, signal: ends.signal })
  on('pointermove', ({ target, movementX, movementY, pointerType }) => {
    // The page can move below a pointer that rests, and nobody asked for a name then.
    if (pointerType === 'mouse' && (movementX || movementY)) restOn(tipFor(target), true)
  })
  on('focusin', ({ target }) => {
    if (target instanceof Element && target.matches(':focus-visible')) restOn(tipFor(target), false)
  })
  on('focusout', () => restOn(null, false))
  // Whoever presses something knows it. Any key closes it too, such as Escape.
  on('pointerdown', hide)
  on('keydown', hide)
  document.documentElement.addEventListener('pointerleave', () => restOn(null, true), {
    signal: ends.signal,
  })
  return () => {
    hide()
    ends.abort()
  }
}

/** The name of a button without words, while the mouse or the keyboard rests on it. */
export function Tips() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => watchButtons(box.current!), [])
  // Screen readers say the name of the button already.
  return (
    <div
      ref={box}
      popover="manual"
      aria-hidden
      className="appears pointer-events-none inset-auto m-1 max-w-60 rounded-xs bg-foreground px-2.5 py-1 text-sm text-background wrap-anywhere [position-area:block-end_span-all] [position-try-fallbacks:flip-block]"
    />
  )
}
