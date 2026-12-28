import type { ListEntry } from '@shared/messages/lists'

/** Which videos of a list the user wants to see and save, as it was typed. */
export interface ListFilter {
  words: string
  /** See readLength. */
  shortest: string
  longest: string
  period: Period
}
/** A year is written like "2026". */
export type Period = 'any' | 'week' | 'month' | 'year' | `${number}`
export const NO_FILTER: ListFilter = { words: '', shortest: '', longest: '', period: 'any' }

/** The list as the site has it, turned around, or by date. */
export type ListOrder = 'list' | 'reverse' | 'newest'

/** A video with its place in the chosen order, counted from 1. */
export interface PlacedEntry {
  entry: ListEntry
  place: number
}

const DAY_MS = 24 * 60 * 60 * 1000
const DAYS = { week: 7, month: 30, year: 365 }
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10)

/** Days are written like "2026-12-25", so they can be compared as text. */
function firstAndLast(period: Period, now: number): [first: string, last: string] {
  if (period === 'any') return ['', '9999']
  if (period === 'week' || period === 'month' || period === 'year') {
    return [dayOf(now - DAYS[period] * DAY_MS), '9999']
  }
  return [`${period}-01-01`, `${period}-12-31`]
}

/** Accents and capital letters make no difference. */
const plain = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()

/** Whether a title has all of these words, in any order and also as parts of others. */
export function titleHas(words: string): (title: string) => boolean {
  const wanted = plain(words).split(/\s+/).filter(Boolean)
  if (wanted.length === 0) return () => true
  return (title) => {
    const name = plain(title)
    return wanted.every((word) => name.includes(word))
  }
}

/** Undefined when the list does not say what the filter needs to know. */
export function filterFor(
  filter: ListFilter,
  now: number,
): (entry: ListEntry) => boolean | undefined {
  const { words, shortest, longest, period } = filter
  const hasWords = titleHas(words)
  const from = readLength(shortest) ?? 0
  const to = readLength(longest) ?? Infinity
  const [first, last] = firstAndLast(period, now)
  const needs = { length: needsLength(filter), day: period !== 'any' }
  return ({ title, durationSeconds: seconds, publishedOn: day }) => {
    if (!hasWords(title ?? '')) return false
    if (seconds !== null && (seconds < from || seconds > to)) return false
    if (day !== null && (day < first || day > last)) return false
    if ((needs.length && seconds === null) || (needs.day && day === null)) return undefined
    return true
  }
}
/** What cannot be read as a length is no limit. */
export const needsLength = ({ shortest, longest }: ListFilter): boolean =>
  typeof readLength(shortest) === 'number' || typeof readLength(longest) === 'number'

/** Those without a date come last when the newest are first. */
export function inOrder(entries: readonly ListEntry[], order: ListOrder): PlacedEntry[] {
  const sorted = [...entries]
  if (order === 'reverse') sorted.reverse()
  if (order === 'newest') {
    sorted.sort((a, b) => (b.publishedOn ?? '').localeCompare(a.publishedOn ?? ''))
  }
  return sorted.map((entry, index) => ({ entry, place: index + 1 }))
}

/**
 * Seconds, from a length in minutes like "5" or "2.5", or one like "1:30". Null for none, and undefined
 * when it is neither.
 */
export function readLength(text: string): number | null | undefined {
  const typed = text.trim().replace(',', '.')
  if (typed === '') return null
  if (/^\d{1,5}(\.\d{1,2})?$/.test(typed)) return Math.round(Number(typed) * 60)
  const [, hours = 0, minutes, seconds] = /^(?:(\d{1,3}):)?(\d{1,3}):([0-5]\d)$/.exec(typed) ?? []
  return minutes === undefined
    ? undefined
    : Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)
}

/** The years in which the videos of a list appeared, the newest first. */
export const yearsOf = (entries: readonly ListEntry[]): `${number}`[] =>
  [...new Set(entries.flatMap(({ publishedOn }) => publishedOn?.slice(0, 4) ?? []))]
    .sort()
    .reverse() as `${number}`[]

/** Whether the list can be wrong about the day by more than a few days. */
export const isRoughDay = (day: string, now: number): boolean =>
  day < dayOf(now - DAYS.month * DAY_MS)
