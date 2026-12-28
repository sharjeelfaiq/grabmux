import { checkVideoLink } from '@shared/facts/sites/video-link'

/** A longer text was hardly meant as a search. */
export const MOST_LETTERS = 200

/** What can be searched for with the text in the field for links. Nothing for a link, also a broken one. */
export function wordsIn(text: string): string | undefined {
  const words = text.trim().replace(/\s+/g, ' ')
  const check = checkVideoLink(words)
  if (check.ok || check.problem !== 'not-a-link' || words.length > MOST_LETTERS) return undefined
  return /^[a-z][\w+.-]*:\S|^www\./i.test(words) ? undefined : words
}
