import '@shared/ui/common/grabmux'
import { aboutFunction, type FunctionId } from '@shared/facts/app/functions'
import type { Did, Hint } from '@shared/facts/guide/hints'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'

interface GuideStore {
  /** The hint for the next time when the page Saved opens. It never comes while the user looks at it. */
  hint: Hint | null
  /** What is new in this version, while the line about it is shown. */
  news: FunctionId[]
  load: () => Promise<void>
  /** Says what the user did. */
  note: (did: Did) => Promise<void>
  /** Asks again, because something else has changed. */
  look: () => Promise<void>
  shown: (hint: Hint) => void
  /** Ends the hint for good. */
  end: (hint: Hint) => void
  newsShown: () => void
  closeNews: () => void

  /** What is typed on the page What Grabmux can do. */
  words: string
  type: (words: string) => void
  /** The function that is unfolded there. */
  open: FunctionId | null
  toggle: (id: FunctionId) => void
  /** Those that stand first, after a press on the line about them. */
  fresh: readonly FunctionId[]
  /** Whether the way back leads to the videos, and not to Settings. */
  isFromVideos: boolean
  /** Opens the page, at one function or with the new ones first. */
  show: (from: 'settings' | 'videos', what?: FunctionId | readonly FunctionId[]) => void
}

export const useGuideStore = create<GuideStore>((set, get) => {
  // Without an answer there is no hint, and that is not worth a message.
  const take = async (ask: () => Promise<Hint | null>) =>
    set({ hint: await ask().catch(() => null) })
  const forget = (ask: Promise<null>) => void ask.catch(() => undefined)
  return {
    hint: null,
    news: [],
    load: async () => set({ news: await grabmux.getNews().catch(() => []) }),
    note: (did) => take(() => grabmux.noteForHints(did)),
    look: () => take(() => grabmux.getHint()),
    shown: ({ id }) => forget(grabmux.hintShown({ id })),
    end: ({ id }) => {
      set({ hint: null })
      forget(grabmux.endHint({ id }))
    },
    newsShown: () => forget(grabmux.newsSeen()),
    closeNews: () => set({ news: [] }),
    words: '',
    type: (words) => set({ words }),
    open: null,
    toggle: (id) => set({ open: get().open === id ? null : id }),
    fresh: [],
    isFromVideos: false,
    show: (from, what) => {
      const one = typeof what === 'string' ? what : null
      set({ words: '', open: one, fresh: one || !what ? [] : (what as readonly FunctionId[]) })
      set({ isFromVideos: from === 'videos' })
      useAppStore.getState().openPage('functions')
    },
  }
})

/** Those that most people can use. The line after an update names the first two that are new. */
const FIRST_NAMED: readonly FunctionId[] = ['follow', 'statuses', 'send', 'collections', 'watch']

export function newsText(news: readonly FunctionId[]): string {
  const named = FIRST_NAMED.filter((id) => news.includes(id))
  const others = news.filter((id) => !named.includes(id))
  const names = [...named, ...others].slice(0, 2).map((id) => aboutFunction(id).name)
  return `New in this version: ${names.join(', and ')}.`
}
