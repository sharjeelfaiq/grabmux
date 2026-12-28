/** Everything in the list from one entry to another, whichever comes first. Nothing if one of them is gone. */
export function between<T>(list: readonly T[], from: T, to: T): T[] {
  const [a, b] = [list.indexOf(from), list.indexOf(to)]
  return a < 0 || b < 0 ? [] : list.slice(Math.min(a, b), Math.max(a, b) + 1)
}
