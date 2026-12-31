import '@shared/ui/common/grabmux'
import type { KeptTextsState, Settings } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { formatBytes } from '@shared/common/format-bytes'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'

export const KEEP_TEXTS = 'Keep the text of saved videos'
export const KEEP_TEXTS_NOTE =
  'The search then also finds what is said in your saved videos, if they have subtitles, and the words below them. Both stay on this device. If you do not save the subtitles too, Grabmux asks the site once more for each video.'

const useKeptTexts = create<{ state: KeptTextsState | null }>(() => ({ state: null }))

const take = (state: Promise<KeptTextsState>): Promise<void> =>
  state.then((state) => useKeptTexts.setState({ state })).catch(() => undefined)

/** While it is on the screen. */
export function watchKeptTexts(): () => void {
  void take(grabmux.getKeptTexts())
  const timer = setInterval(() => {
    if (useKeptTexts.getState().state?.adding) void take(grabmux.getKeptTexts())
  }, 1000)
  return () => clearInterval(timer)
}

/** What a copy for another device can take along. Nothing if there are no texts. */
export function useTextsForCopy(): string | null {
  const { videos = 0, bytes = 0 } = useKeptTexts((kept) => kept.state?.copy) ?? {}
  return videos > 0
    ? `Also the text of ${countVideos(videos)}, about ${formatBytes(bytes)}. Whoever has the file can read it.`
    : null
}

/** What both apps show about the texts under Settings. */
export function useKeptTextLine({ keepTexts }: Pick<Settings, 'keepTexts'>) {
  const { state } = useKeptTexts()
  const { videos = 0, bytes = 0, missing = 0, requests = 0, adding, problem } = state ?? {}
  const kept = `${countVideos(videos)}, ${formatBytes(bytes)}`
  return {
    value: `${keepTexts ? 'On' : 'Off'}${videos > 0 ? `, ${kept}` : ''}`,
    turn: async (keepTexts: boolean) => {
      await useAppStore.getState().setSubtitles({ keepTexts })
      if (!keepTexts) await take(grabmux.stopTexts())
    },
    /** Only when no more are wanted. */
    left:
      !keepTexts && videos > 0
        ? {
            text: `The texts of ${countVideos(videos)} are still here. They take up ${formatBytes(bytes)}.`,
            delete: () => void take(grabmux.deleteTexts()),
          }
        : null,
    older:
      keepTexts && missing > 0 && !adding
        ? {
            text: `${countVideos(missing)} saved before ${missing === 1 ? 'has' : 'have'} no text here, or only a part of it. To add ${missing === 1 ? 'it' : 'them'}, Grabmux asks the sites up to ${requests} times, one video after the other with pauses. You can stop at any time.`,
            name: `Add the text of ${countVideos(missing)}`,
            add: () => void take(grabmux.addTexts()),
          }
        : null,
    adding: adding
      ? {
          text: `${adding.done} of ${countVideos(adding.all)} done`,
          stop: () => void take(grabmux.stopTexts()),
        }
      : null,
    problem,
  }
}
