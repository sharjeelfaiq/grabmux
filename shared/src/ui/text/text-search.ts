import '@shared/ui/common/grabmux'
import type { TextMatch, TextPlace } from '@shared/api'
import { markWords } from '@shared/facts/search/find-words'
import { wordsIn } from '@shared/facts/search/search'
import { timeOf } from '@shared/facts/text/video-text'
import { create } from 'zustand'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import { useVideoStore } from '@shared/ui/video/video-store'
import { playFrom, showTextOf } from './video-text-store'

/** The videos where the words of the field are said. */
const useTextSearch = create<{ words: string; matches: TextMatch[] }>(() => ({
  words: '',
  matches: [],
}))

export const IN_THE_TEXT = 'In the text'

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
  if (/^\w?$/.test(words)) return useTextSearch.setState({ words, matches: [] })
  timer = setTimeout(async () => {
    const matches = await grabmux.findInTexts({ words }).catch(() => [])
    if (useVideoStore.getState().link === link) useTextSearch.setState({ words, matches })
  }, TYPING_MS)
})

function openPlace(item: SavedVideo, { at }: TextPlace, words: string): void {
  const isPlayed = at && playFrom(item, Math.max(at.seconds - BEFORE_SECONDS, 0), at.index)
  // Without its file, there is still the text to read.
  if (!isPlayed) showTextOf(item, words)
}

/** What both apps show below the titles that were found. */
export function useTextMatches() {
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
              ...{ seconds: place.seconds, time, label: `Open at ${time}: ${place.text}` },
              /** Every second one is what was searched for. */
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
