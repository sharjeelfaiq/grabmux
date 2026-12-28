import { placeInFile } from '@shared/facts/parts/place-in-file'
import { joined } from '@shared/facts/search/joined'
import { placesIn, textHas, wantedIn } from '@shared/facts/search/find-words'
import type { TextMatch } from '@shared/messages/kept-texts'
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

export interface FoundVideo {
  title: string
  videoId: string
  file: string
  isAutomatic: boolean
  /** Where the words are said. None if only the title has them. */
  places: { seconds: number; secondsInFile: number | null; text: string }[]
  more: number
}

/** Those with the words in the title, and then those in which they are said. For a terminal. */
export function searchSaved(options: Options, words: string, most?: number): FoundVideo[] {
  const saved = options.history.list()
  const matches = searchTexts(options, words, most)
  const hasWords = textHas(words)
  const inTitle = saved.filter(({ title }) => hasWords(title))
  const spoken = matches.flatMap(({ id }) => saved.find((item) => item.id === id) ?? [])
  return [...new Set([...inTitle, ...spoken])].map((item) => {
    const { id, title, videoId, file, files } = item
    const {
      isAutomatic = false,
      places = [],
      more = 0,
    } = matches.find((one) => one.id === id) ?? {}
    const index = places[0]?.at?.index
    return {
      ...{ title, videoId, isAutomatic, more },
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
  // The longest word says the most about the place.
  const first = own.reduce((best, one) => (one.word.length > best.word.length ? one : best))
  const line = lines.findLast(({ at }) => at <= first.from)
  return {
    seconds: line?.seconds ?? seconds,
    text: around(next ? joined(text, next) : text, first),
  }
}

/** The words with some of what is said before and behind them. */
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
