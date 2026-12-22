import type { Settings } from '@shared/api'
import { create } from 'zustand'

export type Page = 'download' | 'settings' | 'about'

interface AppState {
  page: Page
  /** Null until the backend has answered. */
  settings: Settings | null
  openPage: (page: Page) => void
  loadSettings: () => Promise<void>
}

export const useAppStore = create<AppState>((set) => ({
  page: 'download',
  settings: null,
  openPage: (page) => set({ page }),
  loadSettings: async () => set({ settings: await window.grabmux.getSettings() }),
}))
