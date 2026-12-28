import { parseUrl } from './parse-url'
import { readTime } from '@shared/common/time-text'

const WITH_UNITS = /^(?:(\d{1,3})h)?(?:(\d{1,4})m)?(?:(\d{1,6}(?:\.\d{1,3})?)s?)?$/i
/** What the sites call it. Some write it behind a "#". */
const NAMES = ['t', 'start', 'time_continue']

/** Reads "90", "90s", "1m30s", "1h2m3s" or "1:30". Nothing for zero and for everything else. */
function secondsOf(text: string): number | undefined {
  const [isOne, hours = 0, minutes = 0, seconds = 0] = WITH_UNITS.exec(text) ?? []
  const time = isOne
    ? Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)
    : readTime(text)
  return time || undefined
}

/** The second at which a link starts the video, if it has one. */
export function startIn(link: string): number | undefined {
  const url = parseUrl(link.trim())
  if (!url) return undefined
  const places = [url.searchParams, new URLSearchParams(url.hash.slice(1))]
  const texts = places.flatMap((place) => NAMES.flatMap((name) => place.get(name) ?? []))
  return texts.map(secondsOf).find((time) => time !== undefined)
}

/** A clean link has lost the time. No site gets this part of an address. */
export const withStart = (link: string, start: number | undefined): string =>
  start === undefined ? link : `${link}#t=${start}`
