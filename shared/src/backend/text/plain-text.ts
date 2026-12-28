import { readFile, writeFile } from 'node:fs/promises'
import type { SubtitleFile } from './subtitles'
import { linesOf } from '@shared/backend/parts/cut-subtitles'

const SIGNS: Partial<Record<string, string>> = {
  ...{ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' },
}

/** The words of one line, without what tells a player how to show them. */
export const wordsIn = (line: string): string =>
  line
    .replace(/<[^<>]*>|\{\\[^{}]*\}/g, '')
    .replace(/&(#?\w+);/g, (whole, name: string) => SIGNS[name.toLowerCase()] ?? whole)
    .replace(/\s+/g, ' ')
    .trim()

/** One line of what is said, and when. */
interface Said {
  from: number
  to: number
  text: string
}

/**
 * Only the words of an SRT. Automatic captions show each line once more while the next one appears,
 * and real subtitles repeat something only if it is said again.
 */
export function saidIn(srt: string, isAutomatic: boolean): Said[] {
  const all: Said[] = []
  for (const { from, to, words } of linesOf(srt)) {
    const lines = words.split('\n').map(wordsIn).filter(Boolean)
    const repeated = isAutomatic ? repeatedIn(all, lines) : 0
    all.push(...lines.slice(repeated).map((text) => ({ from, to, text })))
  }
  return all
}

export function plainText(srt: string, isAutomatic: boolean): string {
  return saidIn(srt, isAutomatic)
    .map(({ text }) => `${text}\n`)
    .join('')
}

/** How many of the next lines are those that came last. */
export function repeatedIn(all: readonly Pick<Said, 'text'>[], next: readonly string[]): number {
  for (let count = Math.min(all.length, next.length); count > 0; count--) {
    if (next.slice(0, count).every((line, index) => line === all[all.length - count + index]!.text))
      return count
  }
  return 0
}

/** Makes a text file of an SRT beside it. Nothing if there are no words in it. */
export async function asText({ track, file }: SubtitleFile): Promise<SubtitleFile | undefined> {
  const text = plainText(await readFile(file, 'utf8'), track.isAutomatic)
  if (text === '') return undefined
  const output = file.replace(/srt$/, 'txt')
  await writeFile(output, text)
  return { track, file: output }
}
