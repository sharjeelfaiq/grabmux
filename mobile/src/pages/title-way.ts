/** So far somebody scrolls up before the low title comes back, and down before it goes, in dp. */
const BACK = 24
const AWAY = 8
/** The large title of a part, which scrolls with the page, and the low one in its place. */
export const TITLE = 64

export interface TitleWay {
  /** "ends" is the moment in which the large title is in its place again. */
  title: 'away' | 'low' | 'ends'
  /** The furthest place since the last turn. */
  turn: number
}
export const START: TitleWay = { title: 'away', turn: 0 }

/** What becomes of the low title when the page is so far down now. */
export function titleAt({ title, turn }: TitleWay, y: number): TitleWay {
  if (title === 'low') {
    if (y <= 1) return { title: 'ends', turn: y }
    return y > turn + AWAY ? { title: 'away', turn: y } : { title, turn: Math.min(turn, y) }
  }
  // As long as a part of the large one is seen, another one would only jump.
  if (y > TITLE && y < turn - BACK) return { title: 'low', turn: y }
  return { title: 'away', turn: Math.max(turn, y) }
}
