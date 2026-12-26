/** Whether the place in a list, counted from 1, is meant. */
export type Places = (place: number) => boolean

/** Reads what a person writes for places in a list, like "5 to 20" or "1, 4, 10-12". */
export function readPlaces(text: string): Places | undefined {
  const parts = text.split(/[,;]/).map((part) => part.trim())
  const ranges = parts.flatMap((part) => {
    const [, first, last] = /^(\d{1,6})(?:\s*(?:-|\u2013|to)\s*(\d{1,6}))?$/i.exec(part) ?? []
    if (!first) return []
    const ends = [Number(first), Number(last ?? first)].sort((a, b) => a - b)
    return [ends as [number, number]]
  })
  if (ranges.length === 0 || ranges.length < parts.length) return undefined
  return (place) => ranges.some(([from, to]) => place >= from && place <= to)
}
