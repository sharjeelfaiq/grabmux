import { joined } from '@shared/facts/search/joined'

/** Accents and capital letters make no difference. One letter at a time, so that each one keeps its place. */
const plainLetter = (letter: string) =>
  letter.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
export const plain = (text: string): string =>
  /^[\0-\x7f]*$/.test(text) ? text.toLowerCase() : Array.from(text, plainLetter).join('')

const QUOTE = '"“”„«»'
const WANTED = new RegExp(`[${QUOTE}]([^${QUOTE}]+)[${QUOTE}]|[^\\s${QUOTE}]+`, 'gu')

/** What has to be in a text: each word, and what stands in quotation marks as a whole. */
export function wantedIn(words: string): string[] {
  const all = Array.from(words.matchAll(WANTED), ([word, quoted]) =>
    plain(quoted ?? word)
      .replace(/\s+/g, ' ')
      .trim(),
  )
  return [...new Set(all.filter(Boolean))]
}

/** Whether a text has all of these words, in any order and also as parts of others. */
export function textHas(words: string): (text: string) => boolean {
  const wanted = wantedIn(words)
  if (wanted.length === 0) return () => true
  return (text) => {
    const letters = plain(text)
    return wanted.every((word) => letters.includes(word))
  }
}

export interface Found {
  /** The word that was wanted. */
  word: string
  from: number
  to: number
}

/** Where these words stand in a text, in the order of the text. */
function placesOf(wanted: readonly string[], text: string): Found[] {
  let letters = ''
  /** Where each letter of the plain text comes from. */
  const origins: number[] = []
  let at = 0
  for (const letter of text) {
    // The end of a line is a space too.
    const one = letter === '\n' ? ' ' : plain(letter)
    letters += one
    for (let i = 0; i < one.length; i++) origins.push(at)
    at += letter.length
  }
  origins.push(text.length)
  const found = wanted.flatMap((word) => {
    const places: Found[] = []
    for (let i = letters.indexOf(word); i !== -1; i = letters.indexOf(word, i + word.length)) {
      places.push({ word, from: origins[i]!, to: origins[i + word.length]! })
    }
    return places
  })
  return found.sort((one, other) => one.from - other.from || other.to - one.to)
}

/** So much of the next paragraph is found with this one, because a sentence can go on there. */
export const INTO_NEXT = 120

/** Where these words stand in a paragraph. Nothing if some are missing, also in what follows it. */
export function placesIn(wanted: readonly string[], text: string, next = ''): Found[] {
  const hasAll = (found: Found[]) => wanted.every((word) => found.some((one) => one.word === word))
  const own = placesOf(wanted, text)
  if (hasAll(own)) return own
  const start = next.slice(0, INTO_NEXT)
  // With all of them, the next paragraph is found for itself.
  if (!start || hasAll(placesOf(wanted, start))) return []
  const both = placesOf(wanted, joined(text, start))
  return hasAll(both) ? both.filter(({ from }) => from < text.length) : []
}

/** Every second part is what was searched for. */
export function markWords(text: string, words: string): string[] {
  const parts: string[] = []
  let done = 0
  for (const { from, to } of placesOf(wantedIn(words), text)) {
    if (to <= done) continue
    // Two words can overlap or touch each other.
    if (parts.length > 0 && from <= done) parts[parts.length - 1] += text.slice(done, to)
    else parts.push(text.slice(done, from), text.slice(from, to))
    done = to
  }
  return [...parts, text.slice(done)]
}
