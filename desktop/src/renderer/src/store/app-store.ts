import type { SettingsReply } from '@shared/api'
import type { Container, QualityChoice } from '@shared/quality'
import type { Theme } from '@shared/theme'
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
  setDefaultContainer: (container: Container) => Promise<void>
  setTheme: (theme: Theme) => Promise<void>
  setNotifications: (notifications: boolean) => Promise<void>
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
  setDefaultContainer: async (defaultContainer) =>
    set({ settings: await window.grabmux.setSettings({ defaultContainer }) }),
  setTheme: async (theme) => set({ settings: await window.grabmux.setSettings({ theme }) }),
  setNotifications: async (notifications) =>
    set({ settings: await window.grabmux.setSettings({ notifications }) }),
  confirmNotice: async () =>
    set({ settings: await window.grabmux.setSettings({ noticeRead: true }) }),
}))
