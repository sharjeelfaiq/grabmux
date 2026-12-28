/** Whether a page or a step lies deeper than the last one, or on the way back from it. */
export type Way = 'deeper' | 'back'

/** Undefined between two that lie beside each other. */
export function wayFrom(before: number, now: number): Way | undefined {
  if (before === now) return undefined
  return now > before ? 'deeper' : 'back'
}
