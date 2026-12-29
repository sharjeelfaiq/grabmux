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
