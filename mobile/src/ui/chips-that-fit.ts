/** Between two chips beside each other. */
export const CHIP_GAP = 8
/** So many lines are in view at first. */
const LINES = 2

const countLines = (widths: readonly number[], room: number): number => {
  let lines = 1
  let end = 0
  for (const width of widths) {
    const next = end === 0 ? width : end + CHIP_GAP + width
    if (end > 0 && next > room) lines++
    end = end > 0 && next > room ? width : next
  }
  return lines
}

/**
 * Which chips are in view: as many as fit on two lines together with the one that opens the others. The chosen one is
 * always there.
 */
export function chipsThatFit(widths: readonly number[], room: number, more: number, chosen = -1) {
  const all = widths.map((_, index) => index)
  if (countLines(widths, room) <= LINES) return all
  for (let count = widths.length - 1; count > 0; count--) {
    const shown = all.filter((index) => index < count || index === chosen)
    const line = [...shown.map((index) => widths[index]!), more]
    if (countLines(line, room) <= LINES) return shown
  }
  return all.filter((index) => index === (chosen < 0 ? 0 : chosen))
}
