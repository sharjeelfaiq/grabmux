import '@shared/ui/common/grabmux'
import type { About, LicenceName } from '@shared/api'
import { create } from 'zustand'

interface AboutState {
  /** Null until the backend has answered. */
  about: About | null
  problem: string | null
  load: () => Promise<void>
  read: (name: LicenceName) => Promise<void>
  openWebsite: () => Promise<void>
}

/** The state of one opened About page, so each page makes its own. */
export const createAbout = () =>
  create<AboutState>((set) => ({
    about: null,
    problem: null,
    load: async () => set({ about: await grabmux.getAbout() }),
    read: async (name) => {
      const problem = await grabmux
        .openLicence({ name })
        .catch(() => 'This text could not be opened.')
      set({ problem })
    },
    openWebsite: async () => set({ problem: await grabmux.openWebsite({ page: 'home' }) }),
  }))
