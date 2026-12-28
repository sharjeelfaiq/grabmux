import type { SaidLine } from '@shared/facts/text/said-lines'

/** Chinese, Japanese and Korean letters are twice as wide, and they need no spaces. */
const WIDE = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]/

/** Each wide letter alone, and all others together. */
const PARTS = new RegExp(`${WIDE.source}|(?:(?!${WIDE.source}).)+`, 'gu')

const widthOf = (text: string): number =>
  [...text].reduce((width, letter) => width + (WIDE.test(letter) ? 2 : 1), 0)

interface Piece {
  text: string
  /** The rows that it fills, and how much of the last one. */
  rows: number
  width: number
}

/** Cuts a text where a word ends, so that each piece has room in two rows. */
function piecesOf(text: string, row: number): string[] {
  const pieces: Piece[] = []
  for (const word of text.split(/\s+/)) {
    // A line may end between two wide letters.
    for (const [index, part] of (word.match(PARTS) ?? []).entries()) {
      const width = widthOf(part)
      const own = { text: part, rows: Math.ceil(width / row), width: ((width - 1) % row) + 1 }
      const now = pieces.at(-1)
      const joint = index > 0 ? '' : ' '
      const joined = (now?.width ?? 0) + joint.length + width
      if (now && joined <= row) Object.assign(now, { text: now.text + joint + part, width: joined })
      else if (now && now.rows + own.rows <= 2) {
        Object.assign(now, { ...own, text: now.text + joint + part, rows: now.rows + own.rows })
      } else pieces.push(own)
    }
  }
  return pieces.map((piece) => piece.text)
}

/** As few pieces as possible, all about equally long, so that no single word stands alone. */
function evenPiecesOf(text: string, row: number): string[] {
  let pieces = piecesOf(text, row)
  for (let less = row - 1; pieces.length > 1 && less > 3; less--) {
    const shorter = piecesOf(text, less)
    if (shorter.length > pieces.length) break
    pieces = shorter
  }
  return pieces
}

/**
 * What stands under the picture now, in at most two lines, or null. A longer text is shown one piece after
 * the other. The width of a line is in letters.
 */
export function subtitleAt(
  lines: readonly SaidLine[],
  seconds: number,
  width: number,
): string | null {
  const now = lines.filter(({ from, to }) => from <= seconds && seconds < to).slice(-2)
  if (now.length === 0) return null
  const rows = now.flatMap(({ text }) => text.split('\n'))
  if (rows.length <= 2 && rows.every((row) => widthOf(row) <= width)) return rows.join('\n')
  const { from, to, text } = now.at(-1)!
  // Some letters are wider than others, so a little room stays free.
  const pieces = evenPiecesOf(text, Math.max(Math.floor(width * 0.9), 4))
  const at = Math.floor(((seconds - from) / (to - from)) * pieces.length)
  return pieces[Math.min(at, pieces.length - 1)] ?? null
}
