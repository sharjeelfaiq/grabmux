import './grabmux'
import type { CopiedLinks, Settings, SettingsReply } from '@shared/api'
import type { Container, QualityChoice } from '@shared/quality'
import type { Theme } from '@shared/theme'
import { create } from 'zustand'

export type Page = 'download' | 'queue' | 'history' | 'settings' | 'sites' | 'about'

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
  setCopiedLinks: (copiedLinks: CopiedLinks) => Promise<void>
  setOnlyFreeConnection: (onlyFreeConnection: boolean) => Promise<void>
  setFileDetails: (fileDetails: boolean) => Promise<void>
  setChapters: (chapters: boolean) => Promise<void>
  setCover: (cover: Partial<Pick<Settings, 'soundCover' | 'videoCover'>>) => Promise<void>
  confirmNotice: () => Promise<void>
  confirmStoryNotice: () => Promise<void>
}

export const useAppStore = create<AppState>((set) => ({
  page: 'download',
  settings: null,
  openPage: (page) => set({ page }),
  loadSettings: async () => set({ settings: await grabmux.getSettings() }),
  chooseSaveFolder: async () => set({ settings: await grabmux.chooseSaveFolder() }),
  setDefaultQuality: async (defaultQuality) =>
    set({ settings: await grabmux.setSettings({ defaultQuality }) }),
  setDefaultContainer: async (defaultContainer) =>
    set({ settings: await grabmux.setSettings({ defaultContainer }) }),
  setTheme: async (theme) => set({ settings: await grabmux.setSettings({ theme }) }),
  setNotifications: async (notifications) =>
    set({ settings: await grabmux.setSettings({ notifications }) }),
  setCopiedLinks: async (copiedLinks) =>
    set({ settings: await grabmux.setSettings({ copiedLinks }) }),
  setOnlyFreeConnection: async (onlyFreeConnection) =>
    set({ settings: await grabmux.setSettings({ onlyFreeConnection }) }),
  setFileDetails: async (fileDetails) =>
    set({ settings: await grabmux.setSettings({ fileDetails }) }),
  setChapters: async (chapters) => set({ settings: await grabmux.setSettings({ chapters }) }),
  setCover: async (cover) => set({ settings: await grabmux.setSettings(cover) }),
  confirmNotice: async () => set({ settings: await grabmux.setSettings({ noticeRead: true }) }),
  confirmStoryNotice: async () =>
    set({ settings: await grabmux.setSettings({ storyNoticeRead: true }) }),
}))
