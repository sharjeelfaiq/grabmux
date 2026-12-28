import type { Paragraph } from '@shared/facts/text/video-text'
import { saidIn } from './plain-text'

/** A longer silence begins a new paragraph. */
const SILENCE_SECONDS = 4
/** From here on, it ends with the next sentence. */
const ENOUGH = 280
/** Automatic captions often have no sentences. */
const TOO_LONG = 600
const SENTENCE_END = /[.!?…。！？।؟]["'”’»)\]]*$/
/** Chinese, Japanese and Thai have no spaces between words. */
const NO_SPACES = '\\u0e00-\\u0e7f\\u3000-\\u30ff\\u3400-\\u9fff\\uff00-\\uffef'
const BOTH_WITHOUT = new RegExp(`[${NO_SPACES}] (?=[${NO_SPACES}])`, 'g')

/** What an SRT says, as text to read. Each paragraph knows when it begins. */
export function paragraphsIn(srt: string, isAutomatic: boolean): Paragraph[] {
  const all: Paragraph[] = []
  let last = { to: -Infinity, text: '' }
  for (const { from, to, text } of saidIn(srt, isAutomatic)) {
    const now = all.at(-1)
    const isFull =
      last.text.length >= TOO_LONG ||
      (last.text.length >= ENOUGH && SENTENCE_END.test(last.text)) ||
      from - last.to > SILENCE_SECONDS
    if (!now || (isFull && from > now.seconds)) all.push({ seconds: from, text })
    else now.text = `${now.text} ${text}`
    last = { to: Math.max(to, last.to), text: all.at(-1)!.text }
  }
  return all.map(({ seconds, text }) => ({
    seconds,
    text: text.replace(BOTH_WITHOUT, (one) => one[0]!),
  }))
}
