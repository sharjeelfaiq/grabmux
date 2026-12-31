import { placeInFile } from '@shared/facts/parts/place-in-file'
import { joined, oneLine } from '@shared/facts/search/joined'
import { placesIn, textHas, wantedIn, type Found } from '@shared/facts/search/find-words'
import { shownTitle } from '@shared/facts/files/video-name'
import { saysMore } from '@shared/facts/text/description'
import type { BelowMatch, TextMatch } from '@shared/messages/kept-texts'
import type { BackendOptions } from '@shared/backend/options'
import type { TextRow } from '@shared/backend/database/texts'

type Options = Pick<BackendOptions, 'history' | 'texts' | 'settings'>

/** More are found with one more word. */
const MOST_VIDEOS = 20
/** Those of one video that are shown. The others are counted. */
const SHOWN = 3
/** A word that nearly everybody says must not keep the user waiting. */
const MOST_ROWS = 3000
/** Letters before and behind the words. */
const BEFORE = 70
const BEHIND = 130

/** Where these words are said in the saved videos. No site is asked. */
export function searchTexts(
  { history, texts, settings }: Options,
  words: string,
  most = MOST_VIDEOS,
): TextMatch[] {
  const wanted = wantedIn(words)
  if (wanted.length === 0) return []
  const { sponsorParts } = settings.get()
  const saved = new Map<string, ReturnType<typeof history.list>>()
  for (const item of history.list()) {
    saved.set(item.videoId, [...(saved.get(item.videoId) ?? []), item])
  }
  const matches = new Map<string, TextMatch>()
  let read = 0
  for (const row of texts.find(words)) {
    if (++read > MOST_ROWS) break
    const place = placeIn(row, wanted)
    const items = saved.get(row.videoId)
    if (!place || !items) continue
    const known = matches.get(row.videoId)
    if (!known && matches.size === most) break
    // The same video can be saved twice, and one of the files can be only a part of it.
    const [first] = items.flatMap((item) => {
      const at = placeInFile(item, place.seconds, sponsorParts)
      return at === 'missing' ? [] : { id: item.id, at: at === 'unknown' ? null : at }
    })
    if (!first) continue
    const match = known ?? { id: first.id, isAutomatic: row.isAutomatic, places: [], more: 0 }
    matches.set(row.videoId, match)
    // The last one is found first.
    match.places.unshift({ ...place, ...first })
  }
  return [...matches.values()].map(({ places, ...match }) => ({
    ...{ ...match, id: places[0]!.id },
    places: places.slice(0, SHOWN),
    more: Math.max(0, places.length - SHOWN),
  }))
}

/** The saved videos with all of these words below them, with the sentence around the first place. */
export function searchBelow(
  { history, texts }: Pick<Options, 'history' | 'texts'>,
  words: string,
  most = MOST_VIDEOS,
): BelowMatch[] {
  const wanted = wantedIn(words)
  if (wanted.length === 0) return []
  const saved = history.list()
  const matches: BelowMatch[] = []
  for (const { videoId, text } of texts.findBelow(words)) {
    if (matches.length === most) break
    const item = saved.find((one) => one.videoId === videoId)
    // The search for titles has found the others already.
    if (!item || !saysMore(text, shownTitle(item))) continue
    const line = oneLine(text)
    const places = placesIn(wanted, line)
    if (places.length > 0) matches.push({ id: item.id, text: around(line, longestOf(places)) })
  }
  return matches
}

export interface FoundVideo {
  title: string
  videoId: string
  file: string
  isAutomatic: boolean
  /** Where the words are said. None if only the title has them. */
  places: { seconds: number; secondsInFile: number | null; text: string }[]
  more: number
  /** A sentence from the words below the video. Null if they do not have the wanted ones. */
  below: string | null
}

/** Those with the words in the title, then those in which they are said, and then those below which they stand. */
export function searchSaved(options: Options, words: string, most?: number): FoundVideo[] {
  const saved = options.history.list()
  const matches = searchTexts(options, words, most)
  const below = searchBelow(options, words, most)
  const hasWords = textHas(words)
  const inTitle = saved.filter(({ title }) => hasWords(title))
  const others = [...matches, ...below].flatMap(
    ({ id }) => saved.find((item) => item.id === id) ?? [],
  )
  return [...new Set([...inTitle, ...others])].map((item) => {
    const { id, title, videoId, file, files } = item
    const {
      isAutomatic = false,
      places = [],
      more = 0,
    } = matches.find((one) => one.id === id) ?? {}
    const index = places[0]?.at?.index
    return {
      ...{ title, videoId, isAutomatic, more },
      below: below.find((one) => one.id === id)?.text ?? null,
      file: (index !== undefined && files?.[index]?.file) || file,
      places: places.map(({ seconds, at, text }) => ({
        ...{ seconds, text },
        secondsInFile: at?.seconds ?? null,
      })),
    }
  })
}

/** Nothing if these words are not in it, or belong to the next paragraph. */
function placeIn({ paragraph, next }: TextRow, wanted: readonly string[]) {
  const { text, lines, seconds } = paragraph
  const own = placesIn(wanted, text, next)
  if (own.length === 0) return undefined
  const first = longestOf(own)
  const line = lines.findLast(({ at }) => at <= first.from)
  return {
    seconds: line?.seconds ?? seconds,
    text: around(next ? joined(text, next) : text, first),
  }
}

/** The longest word says the most about the place. */
const longestOf = (found: readonly Found[]): Found =>
  found.reduce((best, one) => (one.word.length > best.word.length ? one : best))

/** The words with some of what stands before and behind them. */
function around(text: string, { from, to }: { from: number; to: number }): string {
  const begin = from <= BEFORE ? 0 : beginOfWord(text, from - BEFORE, from)
  const end = to + BEHIND >= text.length ? text.length : endOfWord(text, to + BEHIND, to)
  return `${begin > 0 ? '…' : ''}${text.slice(begin, end).trim()}${end < text.length ? '…' : ''}`
}

/** A language without spaces is cut between two letters. */
function beginOfWord(text: string, at: number, last: number): number {
  const space = text.indexOf(' ', at)
  return space !== -1 && space < last ? space + 1 : whole(text, at)
}
function endOfWord(text: string, at: number, first: number): number {
  const space = text.lastIndexOf(' ', at)
  return space > first ? space : whole(text, at)
}
/** Not between the two halves of one letter. */
const whole = (text: string, at: number) => (/[\udc00-\udfff]/.test(text[at] ?? '') ? at - 1 : at)
