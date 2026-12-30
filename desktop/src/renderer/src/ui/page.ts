import { useEffect } from 'react'
import { hasMotion } from '@/lib/motion'

/**
 * A part of Home. The parts lie beside each other, so one takes the place of the other. At the end is room for the line
 * with news, which lies over it.
 */
export const PAGE =
  'beside min-h-0 flex-1 space-y-6 overflow-auto [scrollbar-gutter:stable] px-4 pt-2 pb-20 md:px-7'

/** Goes to the beginning or the end of the page. Nobody can follow a long way, so only its last part is seen. */
export function goTo(place: 'top' | 'end'): void {
  const page = document.querySelector('main')
  if (!page) return
  const end = place === 'top' ? 0 : page.scrollHeight - page.clientHeight
  const near = 2 * page.clientHeight
  const way = end - page.scrollTop
  if (!hasMotion()) return page.scrollTo({ top: end })
  if (Math.abs(way) > near) page.scrollTo({ top: end - Math.sign(way) * near })
  page.scrollTo({ top: end, behavior: 'smooth' })
}

/** What stands at the top of a page, and how far below its edge. */
function atTop(page: HTMLElement) {
  const { left, top, width } = page.getBoundingClientRect()
  for (let below = 4; below < 100; below += 12) {
    const part = document.elementFromPoint(left + width / 2, top + below)
    // Between two rows there is only the box around all of them.
    if (!part || !page.contains(part) || part.clientHeight > page.clientHeight / 2) continue
    return { part, below: part.getBoundingClientRect().top - top }
  }
  return null
}

/**
 * Keeps the line at the top there while the width of a page changes. The browser does this too, but not when the
 * room at the sides of the page changes with it. Give it to <main>.
 */
export function keepLine(page: HTMLElement | null) {
  if (!page) return
  let width = page.clientWidth
  let place: ReturnType<typeof atTop> = null
  const remember = () => {
    // The browser may scroll because of the new width, before the page was put back.
    if (page.clientWidth === width) place = page.scrollTop > 0 ? atTop(page) : null
  }
  const watch = new ResizeObserver(() => {
    if (page.clientWidth === width) return
    width = page.clientWidth
    if (!place?.part.isConnected) return
    const now = place.part.getBoundingClientRect().top - page.getBoundingClientRect().top
    page.scrollTop += now - place.below
  })
  watch.observe(page)
  page.addEventListener('scroll', remember, { passive: true })
  return () => {
    watch.disconnect()
    page.removeEventListener('scroll', remember)
  }
}

/** What has its own use for the keys. */
const OWN = 'input, textarea, select, video, [role=slider], [role=dialog], [popover]'

/** Home and End, wherever the keyboard is on the page. */
export function useHomeAndEnd(): void {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const { key, target, ctrlKey, shiftKey, altKey } = event
      if ((key !== 'Home' && key !== 'End') || event.defaultPrevented) return
      if (ctrlKey || shiftKey || altKey || (target as Element).closest?.(OWN)) return
      if (document.querySelector('[role=dialog], [popover]:popover-open')) return
      event.preventDefault()
      goTo(key === 'Home' ? 'top' : 'end')
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [])
}
