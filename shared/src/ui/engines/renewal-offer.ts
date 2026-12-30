import '@shared/ui/common/grabmux'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'

interface OfferStore {
  /** For the next time when the page Saved opens. It never comes while the user looks at it. */
  isOffered: boolean
  /** A late answer must not bring it back. */
  wasShown: boolean
  isBusy: boolean
  problem: string | null
  look: () => Promise<void>
  /** It comes once, whatever the answer is. */
  shown: () => void
  /** Answers whether the update is there. Otherwise the line says what went wrong. */
  update: () => Promise<boolean>
  always: () => Promise<void>
}

export const offerText = (isBusy: boolean, problem: string | null): string =>
  isBusy
    ? 'Installing and testing the update'
    : (problem ?? 'There is a new version of the download engine.')

/** The first newer version of the download engine that is found leads to one question. */
export const useOfferStore = create<OfferStore>((set, get) => ({
  isOffered: false,
  wasShown: false,
  isBusy: false,
  problem: null,
  look: async () => {
    // It could not be asked, and that is not worth a message.
    const status = await grabmux.getEngines().catch(() => null)
    set({ isOffered: !get().wasShown && (status?.isOffered ?? false) })
  },
  shown: () => {
    set({ isOffered: false, wasShown: true, problem: null })
    void useAppStore.getState().setRenewal({ renewalOffered: true })
  },
  update: async () => {
    set({ isBusy: true, problem: null })
    const status = await grabmux.installEngines().catch(() => null)
    const problem = status ? status.problem : 'The update could not be installed.'
    set({ isBusy: false, problem })
    return problem === null
  },
  always: () => useAppStore.getState().setRenewal({ renewsItself: true }),
}))
