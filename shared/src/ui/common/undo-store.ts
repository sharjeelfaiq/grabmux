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
  /** The line stays while a pointer, the keyboard or a screen reader is on it. */
  hold: () => void
  /** From now on it stays for the usual time. */
  release: () => void
}

let showMs = 10_000
/** Some people have told their phone that they need more time. */
export const showUndoFor = (ms: number) => void (showMs = ms)

export const useUndoStore = create<UndoStore>((set, get) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const hold = () => clearTimeout(timer)
  const release = () => {
    hold()
    if (get().removal) timer = setTimeout(end, showMs)
  }
  const forget = ({ from }: Removal) => {
    if (from !== 'download') void grabmux.forgetRemoved({ from }).catch(() => undefined)
  }
  const end = () => {
    const { removal } = get()
    set({ removal: null })
    if (removal) forget(removal)
  }

  return {
    removal: null,
    hold,
    release,

    offer: (removal) => {
      const { removal: last } = get()
      const isSame = last?.from === removal.from && removal.from !== 'download'
      if (last && !isSame) forget(last)
      const titles = isSame ? [...last.titles, ...removal.titles] : removal.titles
      set({ removal: { ...removal, titles } })
      release()
    },

    undo: async () => {
      const { removal } = get()
      if (!removal) return
      hold()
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
