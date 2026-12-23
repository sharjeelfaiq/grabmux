import type { SettingsReply } from '@shared/api'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'

export type Page = 'download' | 'queue' | 'history' | 'settings' | 'about'

interface AppState {
  page: Page
  /** Null until the backend has answered. */
  settings: SettingsReply | null
  openPage: (page: Page) => void
  loadSettings: () => Promise<void>
  chooseSaveFolder: () => Promise<void>
  setDefaultQuality: (quality: QualityChoice) => Promise<void>
  confirmNotice: () => Promise<void>
}

export const useAppStore = create<AppState>((set) => ({
  page: 'download',
  settings: null,
  openPage: (page) => set({ page }),
  loadSettings: async () => set({ settings: await window.grabmux.getSettings() }),
  chooseSaveFolder: async () => set({ settings: await window.grabmux.chooseSaveFolder() }),
  setDefaultQuality: async (defaultQuality) =>
    set({ settings: await window.grabmux.setSettings({ defaultQuality }) }),
  confirmNotice: async () =>
    set({ settings: await window.grabmux.setSettings({ noticeRead: true }) }),
}))
