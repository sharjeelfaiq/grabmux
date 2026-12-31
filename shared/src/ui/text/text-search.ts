import '@shared/ui/common/grabmux'
import type { BelowMatch, TextMatch, TextPlace } from '@shared/api'
import { markWords } from '@shared/facts/search/find-words'
import { wordsIn } from '@shared/facts/search/search'
import { timeOf } from '@shared/facts/text/video-text'
import { create } from 'zustand'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import { useVideoStore } from '@shared/ui/video/video-store'
import { playFrom, showTextOf } from './video-text-store'

interface TextSearch {
  words: string
  /** The videos where the words of the field are said. */
  matches: TextMatch[]
  /** Those below which they stand on their site. */
  below: BelowMatch[]
}
const NOTHING = { matches: [], below: [] }
const useTextSearch = create<TextSearch>(() => ({ words: '', ...NOTHING }))

export const IN_THE_TEXT = 'In the text'
export const BELOW_THE_VIDEO = 'In the words below it'

/** Nobody waits for the first letters of a longer word. */
const TYPING_MS = 150
/** The user hears how the sentence begins. */
const BEFORE_SECONDS = 3

let timer: ReturnType<typeof setTimeout> | undefined
useVideoStore.subscribe(({ link }, before) => {
  if (link === before.link) return
  clearTimeout(timer)
  const words = wordsIn(link) ?? ''
  // One letter stands in nearly every text. In Chinese it can be a word.
  if (/^\w?$/.test(words)) return useTextSearch.setState({ words, ...NOTHING })
  timer = setTimeout(async () => {
    const [matches, below] = await Promise.all([
      grabmux.findInTexts({ words }).catch(() => []),
      grabmux.findBelowVideos({ words }).catch(() => []),
    ])
    if (useVideoStore.getState().link === link) useTextSearch.setState({ words, matches, below })
  }, TYPING_MS)
})

function openPlace(item: SavedVideo, { at }: TextPlace, words: string): void {
  const isPlayed = at && playFrom(item, Math.max(at.seconds - BEFORE_SECONDS, 0), at.index)
  // Without its file, there is still the text to read.
  if (!isPlayed) showTextOf(item, words)
}

interface ShownPlace {
  /** Null in the words below a video, which have no time. */
  time: string | null
  label: string
  /** Every second one is what was searched for. */
  parts: string[]
  open: () => void
}
export interface ShownMatch {
  item: SavedVideo
  note: string | null
  places: ShownPlace[]
  more: string | null
  showAll: () => void
}

/** What both apps show below the titles that were found. */
export function useTextMatches(): ShownMatch[] {
  const { words, matches } = useTextSearch()
  const items = useHistoryStore((state) => state.items)
  return matches.flatMap(({ id, isAutomatic, places, more }) => {
    const item = items?.find((item) => item.id === id)
    if (!item) return []
    return {
      item,
      note: isAutomatic ? 'Automatic captions' : null,
      places: places.flatMap((place) => {
        const item = items?.find(({ id }) => id === place.id)
        const time = timeOf(place.seconds)
        return item
          ? {
              ...{ time, label: `Open at ${time}: ${place.text}` },
              parts: markWords(place.text, words),
              open: () => openPlace(item, place, words),
            }
          : []
      }),
      more: more > 0 ? `${more} more ${more === 1 ? 'place' : 'places'}` : null,
      showAll: () => showTextOf(item, words),
    }
  })
}

/** The same for the words that stand below the videos. They come last, because many are only advertising. */
export function useBelowMatches(): ShownMatch[] {
  const { words, below } = useTextSearch()
  const items = useHistoryStore((state) => state.items)
  return below.flatMap(({ id, text }) => {
    const item = items?.find((item) => item.id === id)
    if (!item) return []
    const open = () => showTextOf(item, words)
    const place = { time: null, label: `Read: ${text}`, parts: markWords(text, words), open }
    return { item, note: null, places: [place], more: null, showAll: open }
  })
}
