import './grabmux'
import { countVideos } from '@shared/common/count-videos'
import { create } from 'zustand'

interface Removal {
  /** Removals from the same place are taken back together. */
  from: 'history' | 'queue' | 'download'
  titles: string[]
  undo: () => Promise<unknown>
}

interface UndoStore {
  /** The line about what was removed last. Null when it is too late to have it back. */
  removal: Removal | null
  offer: (removal: Removal) => void
  undo: () => Promise<void>
  /** Nobody is hurried: it stays until the user closes it or turns to something else. Then what was removed is gone. */
  close: () => void
}

export const useUndoStore = create<UndoStore>((set, get) => {
  const forget = ({ from }: Removal) => {
    if (from !== 'download') void grabmux.forgetRemoved({ from }).catch(() => undefined)
  }

  return {
    removal: null,

    close: () => {
      const { removal } = get()
      if (!removal) return
      set({ removal: null })
      forget(removal)
    },

    offer: (removal) => {
      const { removal: last } = get()
      const isSame = last?.from === removal.from && removal.from !== 'download'
      if (last && !isSame) forget(last)
      const titles = isSame ? [...last.titles, ...removal.titles] : removal.titles
      set({ removal: { ...removal, titles } })
    },

    undo: async () => {
      const { removal } = get()
      if (!removal) return
      set({ removal: null })
      await removal.undo()
    },
  }
})

export function removalText({ from, titles }: Removal): string {
  const what = titles.length === 1 ? titles[0]! : countVideos(titles.length)
  switch (from) {
    case 'history':
      return `Removed from the history: ${what}`
    case 'queue':
      return `Removed from the queue: ${what}`
    case 'download':
      return `Stopped: ${what}`
  }
}
