import '@shared/ui/common/grabmux'
import type { CopiedLinks, DriveFolder, MovedSettings, Settings, SettingsReply } from '@shared/api'
import type { Naming } from '@shared/facts/files/naming'
import type { Preset } from '@shared/facts/video/preset'
import type { QualityChoice, UsualContainer } from '@shared/facts/video/quality'
import type { Theme } from '@shared/facts/app/theme'
import { create } from 'zustand'
import type { SettingsGroup } from '@shared/ui/settings/settings-choices'

/** The downloads, what waits and what was saved are all on the page Home. */
export type Page = 'home' | 'watch' | 'settings' | 'functions' | 'sites' | 'apps' | 'about'

/** The parts of Home: what was saved, and what is being saved or waits. */
export type HomePart = 'saved' | 'downloading'

/** Some pages are a part of Settings. */
const BELOW_SETTINGS: readonly Page[] = ['functions', 'sites', 'apps', 'about']
export const pageAbove = (page: Page): Page => (BELOW_SETTINGS.includes(page) ? 'settings' : 'home')

/** The first page has 0, Settings 1, and the pages below Settings 2. */
export const depthOf = (page: Page): number => (page === 'home' ? 0 : 1 + depthOf(pageAbove(page)))

/** What Settings say about subtitles. */
type SubtitleSettings = Pick<
  Settings,
  'subtitleLanguages' | 'subtitleFormat' | 'embedSubtitles' | 'keepTexts'
>

/** What they say about the parts that viewers have marked. */
type SponsorSettings = Pick<Settings, 'sponsorParts' | 'sponsorKinds' | 'sponsorNoticeRead'>

/** What Options says while watching. */
type WatchSettings = Pick<Settings, 'showSubtitles' | 'watchLanguage' | 'subtitleSize'>

interface AppState {
  page: Page
  part: HomePart
  /** Which part of Settings is open, also after its other pages. */
  settingsGroup: SettingsGroup
  /** The line there that is unfolded at once, because the user was led to it. */
  settingsLine: string | null
  /** Null until the backend has answered. */
  settings: SettingsReply | null
  /** Google Drive on this PC, if it was found. */
  drive: DriveFolder | null
  openPage: (page: Page) => void
  openPart: (part: HomePart) => void
  openGroup: (settingsGroup: SettingsGroup) => void
  openSetting: (settingsGroup: SettingsGroup, settingsLine: string) => void
  loadSettings: () => Promise<void>
  chooseSaveFolder: () => Promise<void>
  resetSaveFolder: () => Promise<void>
  findDrive: () => Promise<void>
  /** Answers whether that worked. */
  saveInDrive: () => Promise<boolean>
  setDefaultQuality: (quality: QualityChoice) => Promise<void>
  setDefaultContainer: (container: UsualContainer) => Promise<void>
  /** Another default is set only if one is named. Null is the default quality. */
  setPresets: (presets: Preset[], defaultPreset?: string | null) => Promise<void>
  setDefaultPreset: (id: string) => Promise<void>
  /** The settings of another device. */
  useCopy: (settings: MovedSettings) => Promise<void>
  setTheme: (theme: Theme) => Promise<void>
  setWallpaperColours: (wallpaperColours: boolean) => Promise<void>
  setNotifications: (notifications: boolean) => Promise<void>
  setSounds: (sounds: boolean) => Promise<void>
  setStatusBar: (statusBar: boolean) => Promise<void>
  setSharePanel: (sharePanel: boolean) => Promise<void>
  setCopiedLinks: (copiedLinks: CopiedLinks) => Promise<void>
  setOnlyFreeConnection: (onlyFreeConnection: boolean) => Promise<void>
  setConnection: (change: Partial<Pick<Settings, 'proxy' | 'onlyIPv4'>>) => Promise<void>
  setSpeedLimit: (speedLimit: number | null) => Promise<void>
  setSeveralPieces: (severalPieces: boolean) => Promise<void>
  setUntestedSites: (untestedSites: boolean) => Promise<void>
  setAiApps: (wish: Partial<Pick<Settings, 'aiApps' | 'aiSavedVideos'>>) => Promise<void>
  setRenewal: (wish: Partial<Pick<Settings, 'renewsItself' | 'renewalOffered'>>) => Promise<void>
  setWatching: (wish: Partial<WatchSettings>) => Promise<void>
  setWhenClosed: (whenClosed: Settings['whenClosed']) => Promise<void>
  setFileDetails: (fileDetails: boolean) => Promise<void>
  setChapters: (chapters: boolean) => Promise<void>
  setCover: (cover: Partial<Pick<Settings, 'soundCover' | 'videoCover'>>) => Promise<void>
  setSubtitles: (wish: Partial<SubtitleSettings>) => Promise<void>
  setNaming: (naming: Partial<Naming>) => Promise<void>
  setSponsors: (wish: Partial<SponsorSettings>) => Promise<void>
  confirmNotice: () => Promise<void>
  confirmStoryNotice: () => Promise<void>
}

export const useAppStore = create<AppState>((set) => ({
  page: 'home',
  part: 'saved',
  settingsGroup: 'Saving',
  settingsLine: null,
  settings: null,
  drive: null,
  openPage: (page) => set({ page, settingsLine: null }),
  openPart: (part) => set({ page: 'home', part }),
  openGroup: (settingsGroup) => set({ settingsGroup, settingsLine: null }),
  openSetting: (settingsGroup, settingsLine) =>
    set({ page: 'settings', settingsGroup, settingsLine }),
  loadSettings: async () => set({ settings: await grabmux.getSettings() }),
  chooseSaveFolder: async () => set({ settings: await grabmux.chooseSaveFolder() }),
  resetSaveFolder: async () => set({ settings: await grabmux.resetSaveFolder() }),
  findDrive: async () => set({ drive: await grabmux.findDrive().catch(() => null) }),
  saveInDrive: async () => {
    const settings = await grabmux.saveInDrive().catch(() => null)
    if (settings) set({ settings })
    return settings !== null
  },
  setDefaultQuality: async (defaultQuality) =>
    set({ settings: await grabmux.setSettings({ defaultQuality, defaultPreset: null }) }),
  setPresets: async (presets, defaultPreset) =>
    set({
      settings: await grabmux.setSettings({
        presets,
        ...(defaultPreset !== undefined && { defaultPreset }),
      }),
    }),
  setDefaultPreset: async (defaultPreset) =>
    set({ settings: await grabmux.setSettings({ defaultPreset }) }),
  setDefaultContainer: async (defaultContainer) =>
    set({ settings: await grabmux.setSettings({ defaultContainer }) }),
  useCopy: async (settings) => set({ settings: await grabmux.setSettings(settings) }),
  setTheme: async (theme) => set({ settings: await grabmux.setSettings({ theme }) }),
  setWallpaperColours: async (wallpaperColours) =>
    set({ settings: await grabmux.setSettings({ wallpaperColours }) }),
  setNotifications: async (notifications) =>
    set({ settings: await grabmux.setSettings({ notifications }) }),
  setSounds: async (sounds) => set({ settings: await grabmux.setSettings({ sounds }) }),
  setStatusBar: async (statusBar) => set({ settings: await grabmux.setSettings({ statusBar }) }),
  setSharePanel: async (sharePanel) => set({ settings: await grabmux.setSettings({ sharePanel }) }),
  setCopiedLinks: async (copiedLinks) =>
    set({ settings: await grabmux.setSettings({ copiedLinks }) }),
  setOnlyFreeConnection: async (onlyFreeConnection) =>
    set({ settings: await grabmux.setSettings({ onlyFreeConnection }) }),
  setConnection: async (change) => set({ settings: await grabmux.setSettings(change) }),
  setSpeedLimit: async (speedLimit) => set({ settings: await grabmux.setSettings({ speedLimit }) }),
  setUntestedSites: async (untestedSites) =>
    set({ settings: await grabmux.setSettings({ untestedSites }) }),
  setWatching: async (wish) => set({ settings: await grabmux.setSettings(wish) }),
  setAiApps: async (wish) => set({ settings: await grabmux.setSettings(wish) }),
  setWhenClosed: async (whenClosed) => set({ settings: await grabmux.setSettings({ whenClosed }) }),
  setRenewal: async (wish) => set({ settings: await grabmux.setSettings(wish) }),
  setSeveralPieces: async (severalPieces) =>
    set({ settings: await grabmux.setSettings({ severalPieces }) }),
  setFileDetails: async (fileDetails) =>
    set({ settings: await grabmux.setSettings({ fileDetails }) }),
  setChapters: async (chapters) => set({ settings: await grabmux.setSettings({ chapters }) }),
  setCover: async (cover) => set({ settings: await grabmux.setSettings(cover) }),
  setSubtitles: async (wish) => set({ settings: await grabmux.setSettings(wish) }),
  setNaming: async (naming) => set({ settings: await grabmux.setSettings(naming) }),
  setSponsors: async (wish) => set({ settings: await grabmux.setSettings(wish) }),
  confirmNotice: async () => set({ settings: await grabmux.setSettings({ noticeRead: true }) }),
  confirmStoryNotice: async () =>
    set({ settings: await grabmux.setSettings({ storyNoticeRead: true }) }),
}))
