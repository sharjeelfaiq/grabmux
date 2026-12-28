import type { SaidLine } from '@shared/facts/text/said-lines'
import type { Paragraph } from '@shared/facts/text/video-text'
import { joined, oneLine } from '@shared/facts/search/joined'
import { timedLines } from './timed-lines'

/** One that also knows when each of its lines is said. */
export interface TimedParagraph extends Paragraph {
  lines: { at: number; seconds: number }[]
}

/** A longer silence begins a new paragraph. */
const SILENCE_SECONDS = 4
/** From here on, it ends with the next sentence. */
const ENOUGH = 280
/** Automatic captions often have no sentences. */
const TOO_LONG = 600
const SENTENCE_END = /[.!?…。！？।؟]["'”’»)\]]*$/

/** Written as "0 12.3 45 15.1", because there are very many of them. */
export const linesText = (lines: TimedParagraph['lines']): string =>
  lines.map(({ at, seconds }) => `${at} ${Math.round(seconds * 10) / 10}`).join(' ')
export function readLines(text: string): TimedParagraph['lines'] {
  const numbers = text.split(' ').map(Number)
  return numbers.flatMap((at, index) => {
    const seconds = numbers[index + 1]
    const isOne = index % 2 === 0 && at >= 0 && seconds !== undefined && seconds >= 0
    return isOne ? { at, seconds } : []
  })
}

/** What a file of subtitles says, as text to read. */
export function paragraphsIn(file: string, isAutomatic: boolean): TimedParagraph[] {
  return paragraphsOf(timedLines(file, isAutomatic))
}

function paragraphsOf(said: readonly SaidLine[]): TimedParagraph[] {
  const all: TimedParagraph[] = []
  let lastTo = -Infinity
  for (const { from, to, text } of said) {
    const line = oneLine(text)
    const now = all.at(-1)
    const isFull =
      now !== undefined &&
      (now.text.length >= TOO_LONG ||
        (now.text.length >= ENOUGH && SENTENCE_END.test(now.text)) ||
        from - lastTo > SILENCE_SECONDS)
    if (!now || (isFull && from > now.seconds)) {
      all.push({ seconds: from, text: line, lines: [{ at: 0, seconds: from }] })
    } else {
      const longer = joined(now.text, line)
      now.lines.push({ at: longer.length - line.length, seconds: from })
      now.text = longer
    }
    lastTo = Math.max(to, lastTo)
  }
  return all
}
