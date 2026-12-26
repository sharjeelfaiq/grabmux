import { readFile, writeFile } from 'node:fs/promises'
import type { SubtitleFile } from './subtitles'
import { linesOf } from './cut-subtitles'

const SIGNS: Partial<Record<string, string>> = {
  ...{ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' },
}

/** The words of one line, without what tells a player how to show them. */
const wordsIn = (line: string): string =>
  line
    .replace(/<[^<>]*>|\{\\[^{}]*\}/g, '')
    .replace(/&(#?\w+);/g, (whole, name: string) => SIGNS[name.toLowerCase()] ?? whole)
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Only the words of an SRT. Automatic captions show each line once more while the next one appears,
 * and real subtitles repeat something only if it is said again.
 */
export function plainText(srt: string, isAutomatic: boolean): string {
  const all: string[] = []
  for (const { words } of linesOf(srt)) {
    const lines = words.split('\n').map(wordsIn).filter(Boolean)
    all.push(...lines.slice(isAutomatic ? repeatedIn(all, lines) : 0))
  }
  return all.length > 0 ? `${all.join('\n')}\n` : ''
}

/** How many of the next lines are those that came last. */
function repeatedIn(all: readonly string[], next: readonly string[]): number {
  for (let count = Math.min(all.length, next.length); count > 0; count--) {
    if (next.slice(0, count).every((line, index) => line === all[all.length - count + index]))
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
