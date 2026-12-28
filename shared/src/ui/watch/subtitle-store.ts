import '@shared/ui/common/grabmux'
import { create } from 'zustand'
import type { Settings } from '@shared/api'
import type { SaidLine, SavedTrack } from '@shared/facts/text/said-lines'
import { useAppStore } from '@shared/ui/app/app-store'
import { isFromHistory, useWatchStore, type Watched } from './watch-store'

export const SUBTITLES = 'Subtitles'
export const SUBTITLE_SIZE = 'Size of the subtitles'
export const SIZES = [
  { value: 'small', label: 'Small' },
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
] as const satisfies readonly { value: Settings['subtitleSize']; label: string }[]

interface SubtitleStore {
  /** Those of the video that is being watched. */
  tracks: SavedTrack[]
  /** The one that is shown, or null. */
  shown: string | null
  lines: SaidLine[]
  /** For this video, and in the same language for the next ones. */
  choose: (track: string | null) => Promise<void>
  /** Off, or on again in the last language. */
  turn: () => Promise<void>
}

const NONE = { tracks: [], shown: null, lines: [] }

/** Automatic ones are better than none in the wanted language. */
function wantedOf(tracks: readonly SavedTrack[], language: string | null): SavedTrack | undefined {
  const plain = (name: string) => name.split(',')[0]
  return (
    tracks.find(({ name }) => name === language) ??
    tracks.find(({ name }) => language !== null && plain(name) === plain(language))
  )
}

export const useSubtitleStore = create<SubtitleStore>((set, get) => {
  /** Which video the page shows. Answers about another one come too late. */
  let now: Watched | null = null

  const show = async (track: SavedTrack | undefined) => {
    const one = now
    set({ shown: track?.id ?? null, lines: [] })
    if (!one || !track) return
    const wish = { id: one.item.id, index: one.index, track: track.id }
    const lines = await grabmux.getSubtitleLines(wish).catch(() => null)
    if (now === one && get().shown === track.id) set({ lines: lines ?? [] })
  }
  const look = async (one: Watched | null) => {
    now = one
    set(NONE)
    if (!one) return
    const wish = { id: one.item.id, index: one.index }
    const tracks = await grabmux.getSavedSubtitles(wish).catch(() => [])
    if (now !== one || tracks.length === 0) return
    set({ tracks })
    const { settings } = useAppStore.getState()
    if (settings?.showSubtitles) await show(wantedOf(tracks, settings.watchLanguage))
  }
  useWatchStore.subscribe(({ list, at }) => {
    const one = list?.[at]
    const wanted = one?.kind === 'video' && isFromHistory(one) ? one : null
    if (wanted?.key !== now?.key) void look(wanted)
  })

  return {
    ...NONE,
    choose: async (id) => {
      const track = get().tracks.find((one) => one.id === id)
      await Promise.all([
        useAppStore
          .getState()
          .setWatching({ showSubtitles: !!track, ...(track && { watchLanguage: track.name }) }),
        show(track),
      ])
    },
    turn: async () => {
      const { tracks, shown, choose } = get()
      if (tracks.length === 0) return
      const language = useAppStore.getState().settings?.watchLanguage ?? null
      await choose(shown ? null : (wantedOf(tracks, language) ?? tracks[0]!).id)
    },
  }
})

/** What Options offers. Null for a video without subtitles. */
export function useSubtitleChoices() {
  const { tracks, shown, choose } = useSubtitleStore()
  const { settings, setWatching } = useAppStore()
  if (tracks.length === 0) return null
  return {
    choices: [
      { value: null, label: 'Off' },
      ...tracks.map(({ id, name }) => ({ value: id, label: name })),
    ],
    shown,
    choose: (track: string | null) => void choose(track),
    size: settings?.subtitleSize ?? 'normal',
    setSize: (subtitleSize: Settings['subtitleSize']) => void setWatching({ subtitleSize }),
  }
}
