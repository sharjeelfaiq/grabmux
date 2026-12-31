import '@shared/ui/common/grabmux'
import { create } from 'zustand'

interface AgainStore {
  /** How many failed videos a newer download engine may save. The page Saved asks when it opens the next time. */
  count: number
  look: () => Promise<void>
  answer: (isWanted: boolean) => void
}

/** What the line says, and what its buttons do. */
export const againLine = (count: number, leave: () => void) => ({
  text: `${count} ${count === 1 ? 'video' : 'videos'} failed before this update. Try ${count === 1 ? 'it' : 'them'} again?`,
  button: 'Try again',
  close: () => end(false, leave),
  use: () => end(true, leave),
})

/** One question after an update that the user has made. If Grabmux renews its engine by itself, it does this too. */
export const useAgainStore = create<AgainStore>((set) => ({
  count: 0,
  // It could not be asked, and that is not worth a message.
  look: async () => set({ count: await grabmux.countFailedAgain().catch(() => 0) }),
  answer: (isWanted) => {
    set({ count: 0 })
    void grabmux.tryFailedAgain({ isWanted }).catch(() => undefined)
  },
}))

function end(isWanted: boolean, leave: () => void): void {
  leave()
  useAgainStore.getState().answer(isWanted)
}
