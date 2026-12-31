import '@shared/ui/common/grabmux'
import type { TextOutcome } from '@shared/api'
import { placeInFile } from '@shared/facts/parts/place-in-file'
import { markWords } from '@shared/facts/search/find-words'
import { hasWords } from '@shared/facts/text/description'
import { trackName, type SubtitleTrack } from '@shared/facts/text/subtitles'
import { paragraphsWith, timeOf, type Paragraph } from '@shared/facts/text/video-text'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import { AUTOMATIC_NOTE } from './subtitle-choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useListenStore } from '@shared/ui/listen/listen-store'
import { filesOf, isFromHistory, useWatchStore } from '@shared/ui/watch/watch-store'

/** What the user presses to see it. */
export const READ_TEXT = 'Read the text'
/** The two parts of a text. */
export const WORDS_BELOW = 'The words below it'
export const WHAT_IS_SAID = 'What is said'
export const TEXT_OFFER = 'You can read what is said in it.'

interface Shown {
  videoId: string
  title: string
  /** The saved video. Without it, the text belongs to a link that was pasted. */
  item?: SavedVideo
}

interface VideoTextStore {
  /** The video whose text is open. */
  shown: Shown | null
  /** The words that stand below it on its site, or '' if they say no more than its title. */
  description: string
  /** The languages of the video, and the one that is shown. */
  tracks: SubtitleTrack[]
  track: SubtitleTrack | null
  /** What is said. Null while it is being loaded, and when that failed. */
  paragraphs: Paragraph[] | null
  problem: { message: string; canRetry: boolean } | null
  /** Only what has these words is shown. */
  words: string
  /** What became of copying or saving. */
  note: string | null
  /** With these words in the field for a search. */
  show: (shown: Shown, words?: string) => void
  /** Loads it in this language, or once more. */
  load: (language?: string) => Promise<void>
  search: (words: string) => void
  copy: () => Promise<void>
  save: () => Promise<void>
  /** Opens a link in the words below the video. */
  openLink: (address: string) => Promise<void>
  close: () => void
}

const NONE = 'This video has no subtitles, so there is no text to read.'
const ONLY_BELOW = 'This video has no subtitles.'
const NOT_LOADED = 'The text could not be loaded.'
const NOTHING_YET = { paragraphs: null, problem: null, note: null }
/** Nothing is said in it. */
const isPhoto = (item: SavedVideo | undefined) => item?.quality.kind === 'photo'
const EMPTY = { ...NOTHING_YET, description: '', tracks: [], track: null, words: '' }

/** The words below a video and what is said in it, to read them. */
export const useVideoTextStore = create<VideoTextStore>((set, get) => {
  /** Copies or saves what is shown. */
  const take = async (how: 'copyText' | 'saveText', notes: Record<TextOutcome, string | null>) => {
    const { shown, track, paragraphs, words } = get()
    if (!shown) return
    const language = paragraphs && track?.id
    const input = { videoId: shown.videoId, ...(language && { language }), words }
    const outcome = await grabmux[how](input).catch(() => 'failed' as const)
    if (get().shown === shown) set({ note: notes[outcome] })
  }
  /** They are here already, or as soon as the site was asked for the text. */
  const readBelow = async (shown: Shown) => {
    if (get().description) return
    const description = await grabmux.getWordsBelow({ videoId: shown.videoId }).catch(() => '')
    if (get().shown === shown) set({ description })
  }
  return {
    shown: null,
    ...EMPTY,
    show: (shown, words = '') => {
      set({ shown, ...EMPTY, words })
      void get().load()
    },
    load: async (wanted) => {
      const { shown, tracks, track } = get()
      if (!shown) return
      const language = wanted ?? track?.id
      set({ ...NOTHING_YET, track: tracks.find(({ id }) => id === language) ?? null })
      await readBelow(shown)
      if (get().shown !== shown) return
      if (get().description && isPhoto(shown.item)) return set({ paragraphs: [] })
      const reply = await grabmux
        .getText({ videoId: shown.videoId, ...(language && { language }) })
        .catch(() => ({ status: 'failed' as const, message: NOT_LOADED, others: undefined }))
      // Another one was opened meanwhile, or another language chosen.
      if (get().shown !== shown || reply.status === 'stopped') return
      if (reply.status === 'ok') {
        const { tracks, track, paragraphs } = reply.text
        set({ tracks, track, paragraphs })
      }
      // The site may have been asked just now.
      await readBelow(shown)
      if (get().shown !== shown || reply.status === 'ok') return
      if (reply.status === 'none') set({ problem: { message: NONE, canRetry: false } })
      else set({ problem: { message: reply.message, canRetry: true }, ...reply.others })
    },
    search: (words) => set({ words, note: null }),
    copy: () =>
      take('copyText', { done: 'Copied', closed: null, failed: 'It was not copied. Try again.' }),
    save: () =>
      take('saveText', {
        done: 'Saved as a text file',
        closed: null,
        failed: 'It could not be saved there. Choose another place.',
      }),
    openLink: async (address) => {
      const { shown } = get()
      const note = await grabmux.openLinkBelow({ address }).catch(() => 'It could not be opened.')
      if (get().shown === shown) set({ note })
    },
    close: () => {
      if (!get().shown) return
      set({ shown: null, ...EMPTY })
      void grabmux.stopText().catch(() => undefined)
    },
  }
})

// Another link was pasted or opened.
useVideoStore.subscribe(({ link }, before) => {
  const { shown, close } = useVideoTextStore.getState()
  if (link !== before.link && shown && !shown.item) close()
})

export const showTextOf = (item: SavedVideo, words?: string): void =>
  useVideoTextStore.getState().show({ videoId: item.videoId, title: item.title, item }, words)

/** Plays one of its files from this second. False if that file is not there, or is of another kind. */
export function playFrom(item: SavedVideo, seconds: number, index: number): boolean {
  const file = filesOf(item, 'video', 'sound').find((one) => one.index === index)
  if (!file) return false
  const { list, at, jump, open } = useWatchStore.getState()
  const now = list?.[at]
  if (now && isFromHistory(now) && now.key === file.key) jump(seconds)
  else if (file.kind === 'video') open(item, seconds, index)
  else useListenStore.getState().open(item, seconds, index)
  return true
}

/** The text of a pasted link is one step further than the video. */
export const useIsTextStep = (): boolean =>
  useVideoTextStore(({ shown }) => shown !== null && !shown.item)

/** A question or a panel lies above the video that is being watched, so it waits. */
export const isHeld = (): boolean =>
  useHistoryStore.getState().deleting !== null ||
  useVideoTextStore.getState().shown !== null ||
  useCollectionStore.getState().shown !== null
export function useIsHeld(): boolean {
  const isAsked = useHistoryStore((state) => state.deleting !== null)
  const isRead = useVideoTextStore((state) => state.shown !== null)
  const isSorted = useCollectionStore((state) => state.shown !== null)
  return isAsked || isRead || isSorted
}

/** Plays the video from this second of the text. Nothing if that is not in a saved file. */
function jumpTo(item: SavedVideo | undefined, seconds: number): (() => void) | null {
  if (!item) return null
  const { settings } = useAppStore.getState()
  const place = placeInFile(item, seconds, settings?.sponsorParts ?? 'off')
  if (typeof place === 'string') return null
  if (!filesOf(item, 'video', 'sound').some(({ index }) => index === place.index)) return null
  return () => {
    useVideoTextStore.getState().close()
    playFrom(item, place.seconds, place.index)
  }
}

/** Everything that both apps show of a text. */
export function useVideoText() {
  const store = useVideoTextStore()
  const { shown, description, tracks, track, paragraphs, problem, words, note } = store
  if (!shown) return null
  const { item, title } = shown
  const found = paragraphs ? paragraphsWith(paragraphs, words) : []
  const isSearch = words.trim() !== ''
  const hasBelow = description !== ''
  const isFoundBelow = hasWords(description, words)
  const count = found.length + (isFoundBelow ? 1 : 0)
  const places = `${count} ${count === 1 ? 'place' : 'places'}`
  const counted = count > 0 ? `${places} with these words` : 'No place with these words'
  const isOnlyBelow = hasBelow && problem?.message === NONE
  return {
    title,
    problem: isOnlyBelow ? null : problem,
    isLoading: !paragraphs && !problem,
    languages: tracks.map((one) => ({ value: one.id, label: trackName(one) })),
    language: track?.id ?? '',
    /** The words below the video, which come first. Those that do not have the wanted ones are left out. */
    hasBelow,
    below: isFoundBelow ? description : null,
    about: isOnlyBelow
      ? ONLY_BELOW
      : paragraphs?.length === 0 && track
        ? 'Nothing is said in it.'
        : paragraphs && track?.isAutomatic
          ? AUTOMATIC_NOTE
          : null,
    /** Without it, there is nothing to search. */
    hasText: hasBelow || (paragraphs !== null && paragraphs.length > 0),
    /** Whether something stands under the heading of what is said. */
    isSaid: !hasBelow || !isPhoto(item),
    found: found.map(({ seconds, text }) => ({
      seconds,
      time: timeOf(seconds),
      /** Every second one is what was searched for. */
      parts: markWords(text, words),
      jump: jumpTo(item, seconds),
    })),
    canTake: count > 0,
    /** Read out while somebody searches. */
    status: note ?? (isSearch && (paragraphs || hasBelow) ? counted : null),
    copyLabel: isSearch ? `Copy ${places}` : 'Copy text',
    saveLabel: isSearch ? `Save ${places}` : 'Save as text file',
  }
}
