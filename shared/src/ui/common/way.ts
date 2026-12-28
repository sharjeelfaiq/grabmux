import { pageAbove, type Page } from '@shared/ui/app/app-store'

/** Whether a page or a step lies deeper than the last one, or on the way back from it. */
export type Way = 'deeper' | 'back'

/** The first page has 0, Settings 1, and the pages below Settings 2. */
export const depthOf = (page: Page): number => (page === 'home' ? 0 : 1 + depthOf(pageAbove(page)))

/** Undefined between two that lie beside each other. */
export function wayFrom(before: number, now: number): Way | undefined {
  if (before === now) return undefined
  return now > before ? 'deeper' : 'back'
}
