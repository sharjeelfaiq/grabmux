/** Files keep times in steps, and those of a WebM are a thousandth of a second. */
export const STEP = 0.0015

/** A picture as it stands in the file. */
interface Picture {
  shown: number
  decoded: number
  isFull: boolean
}

/** What of the file is made again and what is copied. All times are those that stand in the file. */
interface Seam {
  /** When the first picture is shown, and how many are made again from there on. */
  start: number
  before: number
  /** The full picture from which on everything is copied. */
  full: number
  /** Copying ends before the picture that is decoded at this time. Without it, the rest is copied. */
  stop?: number
  /** A few pictures at the end, if they can only be decoded with one that comes after the end. */
  after?: { start: number; count: number }
  /** By how much the full picture is decoded before it is shown. */
  delay: number
}

/** Finds the seam in the pictures at the beginning and at the end, in the order in which they are decoded. */
export function planSeam(
  first: readonly Picture[],
  last: readonly Picture[] | undefined,
  start: number,
  end: number,
): Seam | undefined {
  const at = first.findIndex(({ shown, isFull }) => isFull && shown >= start - STEP)
  const full = first[at]?.shown
  if (full === undefined || full >= end - STEP) return undefined
  const behind = first.slice(at)
  // These need pictures from before the seam.
  if (behind.some(({ shown }) => shown < full)) return undefined
  const again = first
    .map(({ shown }) => shown)
    .filter((shown) => shown >= start - STEP && shown < full - STEP)
    .sort((a, b) => a - b)
  const delay = Math.max(0, full - first[at]!.decoded)
  const seam = { start: again[0] ?? full, before: again.length, full, delay }
  if (!last) return seam

  const from = last.findIndex(({ shown, isFull }) => isFull && shown >= full - STEP)
  if (from < 0) return undefined
  const rest = last.slice(from)
  const wanted = rest
    .map(({ shown }) => shown)
    .filter((shown) => shown < end - STEP)
    .sort((a, b) => a - b)
  // Up to here, the pictures that are decoded are the ones that are shown.
  let copied = 0
  let latest = -Infinity
  for (const [index, { shown }] of rest.entries()) {
    if (shown >= end - STEP) break
    latest = Math.max(latest, shown)
    if (latest === wanted[index]) copied = index + 1
  }
  const stop = rest[copied]?.decoded
  const [missing] = wanted.slice(copied)
  return {
    ...seam,
    ...(stop !== undefined && { stop }),
    ...(missing !== undefined && { after: { start: missing, count: wanted.length - copied } }),
  }
}
