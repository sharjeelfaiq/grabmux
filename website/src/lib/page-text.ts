import { createHash } from 'node:crypto'

/** The day each text of the website last changed, and by what it is recognised (GM-355). */
export type Changed = Record<string, { day: string; text: string }>

/**
 * The releases with which the texts are compared: those that are published now. Otherwise each new
 * version would look like a change by us.
 */
export const COMPARED_RELEASES = 'tests/saved-windows-release.json,tests/saved-android-release.json'

/**
 * What a page says between header and footer, in short. Left out are its look, the way back, and
 * that a test result has become old, because this appears by itself with time.
 */
export function textMark(html: string): string {
  const main = /<main\b[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1]
  if (!main) throw new Error('The page has no main part')
  const text = main
    .replace(/<nav\b[\s\S]*?<\/nav>/g, ' ')
    .replace(/<p\b[^>]*data-old-result[\s\S]*?<\/p>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return createHash('sha256').update(text).digest('hex').slice(0, 12)
}
