/** The button that lost the keyboard because it was switched off, until the keyboard is somewhere else. */
let off: Element | null = null

/** Once, before anything is drawn. */
export function followKeyboard(): void {
  document.addEventListener('focusin', () => (off = null))
  document.addEventListener('focusout', ({ target }) => {
    off = target instanceof Element && target.matches(':disabled') ? target : null
  })
}

/** What opens something above the page. A button that was pressed is often off until an answer is there. */
export const openerNow = (): Element | null =>
  document.activeElement === document.body ? off : document.activeElement

/**
 * Where the keyboard goes on after something above the page was closed. What opened it may be gone by then,
 * for example with a video that was deleted.
 */
export function goOn(opener: Element | null): void {
  const isNowhere = () => document.activeElement === document.body
  if (!isNowhere()) return
  if (opener instanceof HTMLElement && opener !== document.body) opener.focus()
  // A panel that is still open covers the page.
  const panel = [...document.querySelectorAll<HTMLElement>('dialog[open]')].findLast(
    (one) => !one.closest('.leaving'),
  )
  if (isNowhere()) (panel ?? document.getElementById('link'))?.focus()
}
