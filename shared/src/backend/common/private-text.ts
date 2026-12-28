import { hideHome } from '@platform/system'
import { cleanLink } from '@shared/facts/sites/video-link'

/**
 * Logs may be shared with others, and people paste them into public reports. So nothing of an address
 * stays but the name of its website, whatever site it is: the rest can hold the user's own internet
 * address or a key. Only the plain link of a public video or list on a known site is kept.
 */
const ADDRESS = /\b([a-z][a-z\d+.-]{0,30}:)(?:\\?\/){2}([^\s"<>]*)/gi
/** What closes a sentence, a list or a quotation behind an address. */
const BEHIND = /['’”)\]},.;:]{1,10}$/
/** The same with every sign encoded, as inside another address. */
const ENCODED = /\bhttps?%3A(?:%2F|\/){2}[^\s"'<>]*/gi
/** An address without the name of its website, when it has options. */
const PATH = /(^|[\s"'(=])\/[^\s"'<>?]{0,500}\?[^\s"'<>]*/gm

function plainAddress(_all: string, scheme: string, rest: string): string {
  const end = BEHIND.exec(rest)?.[0] ?? ''
  const address = rest.slice(0, rest.length - end.length).replaceAll('\\/', '/')
  const known = /^https?:$/i.test(scheme) && cleanLink(`${scheme}//${address}`)
  if (known) return known + end
  const [place = ''] = address.split(/[/?#\\]/)
  const login = place.lastIndexOf('@')
  const host = login < 0 ? place : `...${place.slice(login)}`
  const isWhole = address === place || address === `${place}/`
  return `${scheme}//${host}${isWhole ? address.slice(place.length) : '/...'}${end}`
}

/** Everything behind such a word goes, because nobody knows where a value ends. */
const HEADERS =
  /((?:\b(?:set-)?cookies?2?|\b(?:proxy-)?authorization)\\?["']?\s*[:=]|(?<![\w-])-cookies["']?,?\s)[^\S\n]*\S.*/gi
/** One line of a cookie file, also when a program has written out its tabs. */
const COOKIE_LINE = /^.*(?:\t|\\t)(?:TRUE|FALSE)(?:\t|\\t).*/gim
const BEARER = /\b(bearer|basic)\s+(?=\S{0,200}[\d=])[\w+/=.~-]{8,}/gi
const NAMED =
  /((?:key|token|secret|passwo?r?d|passwd|signature|credentials?|session|sid|sig|hmac|csrf|auth)[\w-]{0,20}\\?["']?(?:=|:\s?)\\?["']?)[^\s"',;&\\]+/gi
/** Nothing that a person would write is this long and has digits in it. */
const LONG = /[\w-]{32,}/g
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

/** Four numbers up to 255. The version of a browser looks the same, and 0.0.0.0 is no one's. */
const IPV4 =
  /(?<![\w.]|(?:Chrome|Chromium|Edg|OPR|Safari|Version)\/)(?!0\.0\.0\.0|127\.)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?!\w|\.\d)/g
/** Has to be cut into parts by colons, so it finds times too. isIPv6 leaves those out. */
const MAYBE_IPV6 = /(?<![\w:.%])(?:[\da-f]{0,4}(?::|%3A)){2,7}[\da-f]{0,4}(?![\w:])/gi

const isIPv6 = (text: string): boolean => {
  const parts = text.replace(/%3A/gi, ':')
  return parts.length > 2 && (parts.includes('::') || parts.split(':').length === 8)
}

/** yt-dlp names a video of an untested site after the last part of its address. */
const NAMED_BY_ADDRESS = [
  /(\[generic\] )(?!Extracting URL|Falling back)[^:]{0,300}(?=: )/g,
  /(\[info\] )[^:]{0,300}(?=: Downloading )/g,
]

const RULES: [RegExp, string | ((...found: string[]) => string)][] = [
  // yt-dlp repeats a damaged line of a cookie file in its warning.
  [/(skipping cookie file entry).*/gi, '$1'],
  [COOKIE_LINE, '...'],
  [HEADERS, '$1 ...'],
  [ADDRESS, plainAddress],
  [ENCODED, '...'],
  [PATH, '$1/...'],
  [BEARER, '$1 ...'],
  [
    LONG,
    (text = '') => (/\d/.test(text) && /[a-z]/i.test(text) && !UUID.test(text) ? '...' : text),
  ],
  [NAMED, '$1...'],
  [IPV4, '...'],
  [MAYBE_IPV6, (text = '') => (isIPv6(text) ? '...' : text)],
  ...NAMED_BY_ADDRESS.map((rule): [RegExp, string] => [rule, '$1...']),
]

/** "words" is what the user searched for, wherever yt-dlp writes it out. */
export function hidePrivateText(line: string, words?: string): string {
  let text = words ? line.replaceAll(words, '...') : line
  for (const [rule, hidden] of RULES) text = text.replace(rule, hidden as string)
  return hideHome(text)
}
