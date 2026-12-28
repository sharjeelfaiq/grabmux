/** What stands beside each other in a list, with the places of its first item and of the one after its last. */
interface Row {
  top: number
  height: number
  from: number
  to: number
}
export interface Grid {
  columns: number
  /** Between two rows. */
  gap: number
  /** The first item has a row of its own. */
  hasLead: boolean
}

export function rowsOf(heights: readonly number[], { columns, gap, hasLead }: Grid): Row[] {
  const rows: Row[] = []
  let [top, from] = [0, 0]
  while (from < heights.length) {
    const to = Math.min(from + (hasLead && from === 0 ? 1 : columns), heights.length)
    const height = Math.max(...heights.slice(from, to))
    rows.push({ top, height, from, to })
    top += height + gap
    from = to
  }
  return rows
}

/** The number of the last row that begins above this place. */
export const rowAt = (rows: readonly Row[], y: number): number =>
  Math.max(
    rows.findLastIndex(({ top }) => top <= y),
    0,
  )

/** The last item that a finger has reached, in the order in which they are read. */
export function itemAt(rows: readonly Row[], columns: number, x: number, y: number): number {
  const row = rows[rowAt(rows, y)]
  if (!row || y < 0) return 0
  const last = row.to - 1
  // Below a row, all of it was reached.
  if (y >= row.top + row.height) return last
  return Math.min(row.from + Math.max(Math.floor(x * columns), 0), last)
}
