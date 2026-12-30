import type { SaidLine } from '@shared/facts/text/said-lines'
import { repeatedIn, wordsIn } from './plain-text'

/** More than anybody says in a day. */
const MOST_LINES = 40_000
/** A line this long is no subtitle. */
const LONGEST_LINE = 2000
const STAMP = String.raw`(?:(\d{1,4}):)?(\d{1,2}):(\d{1,2})[,.](\d{1,3})`
const TIMES = new RegExp(`^\\s*${STAMP}\\s*-->\\s*${STAMP}`)
/** Its fields before the words: layer, start, end, style, name, three margins and an effect. */
const DIALOGUE = new RegExp(`^Dialogue:[^,]*,\\s*${STAMP}\\s*,\\s*${STAMP}\\s*,(?:[^,]*,){6}(.*)$`)
/** ASS can draw a picture out of numbers. */
const DRAWING = /\{[^{}]*\\p[1-9]/

const secondsOf = ([hours = '0', minutes, seconds, rest]: (string | undefined)[]): number =>
  Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(`0.${rest}`)

interface Block {
  from: number
  to: number
  lines: string[]
}

const blockOf = (times: RegExpExecArray, lines: string[]): Block => ({
  from: secondsOf(times.slice(1, 5)),
  to: secondsOf(times.slice(5, 9)),
  lines,
})

/** SRT and VTT look the same here. What is no line of a speaker has no times. */
function blocksIn(text: string): Block[] {
  const all: Block[] = []
  let now: Block | null = null
  for (const line of text.split('\n')) {
    const times = TIMES.exec(line.slice(0, LONGEST_LINE))
    if (times) {
      // The number of this one, after a line that only looks empty.
      const before = now?.lines ?? []
      if (/^\d+$/.test(before.at(-1) ?? '') && before.at(-2)?.trim() === '') before.pop()
      now = blockOf(times, [])
      all.push(now)
      if (all.length > MOST_LINES) break
    } else if (line === '') now = null
    else now?.lines.push(line.slice(0, LONGEST_LINE))
  }
  return all
}

const dialoguesIn = (text: string): Block[] =>
  text
    .split('\n', MOST_LINES)
    .flatMap((line) => {
      const found = DIALOGUE.exec(line.slice(0, LONGEST_LINE))
      if (!found || DRAWING.test(found[9]!)) return []
      const words = found[9]!.replace(/\{[^{}]*\}/g, '').replaceAll('\\h', ' ')
      return [blockOf(found, words.split(/\\n/i))]
    })
    .sort((one, other) => one.from - other.from)

/**
 * The plain words of a subtitle file, and when they are said. Colours, places and code are left out, and a
 * damaged part is skipped. Automatic captions say each line once more while the next one appears.
 */
export function timedLines(file: string, isAutomatic: boolean): SaidLine[] {
  const text = file.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const blocks = text.includes('\nDialogue:') ? dialoguesIn(text) : blocksIn(text)
  const all: SaidLine[] = []
  let said: { text: string }[] = []
  for (const { from, to, lines } of blocks) {
    if (!(to > from)) continue
    const words = lines.map(wordsIn).filter(Boolean)
    const repeated = isAutomatic ? repeatedIn(said, words) : 0
    const isNew = words.length > repeated
    if (words.length > 0) said = words.map((text) => ({ text }))
    if (isNew) all.push({ from, to, text: inTwo(words.slice(repeated)) })
    // The same words are still there.
    else if (words.length > 0 && all.length > 0) all.at(-1)!.to = Math.max(to, all.at(-1)!.to)
  }
  return all
}

const inTwo = (words: string[]): string => words.join(words.length > 2 ? ' ' : '\n')
