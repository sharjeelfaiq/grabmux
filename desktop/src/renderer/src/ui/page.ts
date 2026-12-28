import { useEffect } from 'react'
import { hasMotion } from '@/lib/motion'

/** A part of Home. The parts lie beside each other, so one takes the place of the other. */
export const PAGE = 'beside min-h-0 flex-1 space-y-6 overflow-auto px-4 pt-2 pb-8 md:px-7'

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
