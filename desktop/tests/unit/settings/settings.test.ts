import type { Database } from 'better-sqlite3'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { USUAL_SPONSORS } from '@shared/facts/parts/sponsors'
import { openDatabase } from '../../../src/main/database/open-database'
import { FIRST_PRESETS } from '@shared/facts/video/preset'
import { SettingsStore } from '@shared/backend/database/settings'
import { USUAL_NAMING } from '@shared/facts/files/naming'

const DOWNLOADS = 'C:\\Users\\me\\Downloads'
let database: Database
beforeEach(() => {
  database = openDatabase(':memory:')
})
afterEach(() => database.close())

it('starts with defaults and remembers changes', () => {
  const store = new SettingsStore(database, DOWNLOADS)
  expect(store.get()).toEqual({
    saveFolder: DOWNLOADS,
    defaultQuality: { kind: 'best' },
    defaultContainer: 'mp4',
    noticeRead: false,
    storyNoticeRead: false,
    aiApps: false,
    aiSavedVideos: false,
    showSubtitles: false,
    watchLanguage: null,
    subtitleSize: 'normal',
    renewsItself: false,
    renewalOffered: false,
    hiddenNoticeRead: false,
    windowZoom: 0,
    whenClosed: 'ask',
    ...USUAL_SPONSORS,
    theme: 'system',
    wallpaperColours: false,
    notifications: true,
    sounds: true,
    notificationSound: 'two-lines',
    statusBar: true,
    sharePanel: true,
    copiedLinks: 'fill',
    onlyFreeConnection: false,
    proxy: 'system',
    onlyIPv4: false,
    severalPieces: true,
    untestedSites: true,
    presets: [...FIRST_PRESETS],
    defaultPreset: null,
    speedLimit: null,
    fileDetails: true,
    chapters: true,
    soundCover: 'whole',
    videoCover: false,
    subtitleLanguages: [],
    subtitleFormat: 'srt',
    embedSubtitles: false,
    keepTexts: true,
    ...USUAL_NAMING,
  })
  store.set({ saveFolder: 'D:\\Videos' })
  store.set({ defaultQuality: { kind: 'resolution', resolution: 720 }, noticeRead: true })
  store.set({ defaultContainer: 'mkv', theme: 'dark', sounds: false })
  store.set({ notifications: false, copiedLinks: 'off' })
  expect(new SettingsStore(database, DOWNLOADS).get()).toEqual({
    saveFolder: 'D:\\Videos',
    defaultQuality: { kind: 'resolution', resolution: 720 },
    defaultContainer: 'mkv',
    noticeRead: true,
    storyNoticeRead: false,
    aiApps: false,
    aiSavedVideos: false,
    showSubtitles: false,
    watchLanguage: null,
    subtitleSize: 'normal',
    renewsItself: false,
    renewalOffered: false,
    hiddenNoticeRead: false,
    windowZoom: 0,
    whenClosed: 'ask',
    ...USUAL_SPONSORS,
    theme: 'dark',
    wallpaperColours: false,
    notifications: false,
    sounds: false,
    notificationSound: 'two-lines',
    statusBar: true,
    sharePanel: true,
    copiedLinks: 'off',
    onlyFreeConnection: false,
    proxy: 'system',
    onlyIPv4: false,
    severalPieces: true,
    untestedSites: true,
    presets: [...FIRST_PRESETS],
    defaultPreset: null,
    speedLimit: null,
    fileDetails: true,
    chapters: true,
    soundCover: 'whole',
    videoCover: false,
    subtitleLanguages: [],
    subtitleFormat: 'srt',
    embedSubtitles: false,
    keepTexts: true,
    ...USUAL_NAMING,
  })
})

it('uses the default for a damaged value', () => {
  const save = database.prepare('INSERT INTO settings VALUES (?, ?)')
  save.run('defaultQuality', '{"kind":"worst"}')
  save.run('saveFolder', 'not json')
  save.run('defaultContainer', '"avi"')
  save.run('theme', '"blue"')
  save.run('notifications', '"yes"')
  save.run('sounds', '1')
  save.run('notificationSound', '"loud"')
  save.run('copiedLinks', '"always"')
  save.run('old', '1')
  expect(new SettingsStore(database, DOWNLOADS).get()).toEqual({
    saveFolder: DOWNLOADS,
    defaultQuality: { kind: 'best' },
    defaultContainer: 'mp4',
    noticeRead: false,
    storyNoticeRead: false,
    aiApps: false,
    aiSavedVideos: false,
    showSubtitles: false,
    watchLanguage: null,
    subtitleSize: 'normal',
    renewsItself: false,
    renewalOffered: false,
    hiddenNoticeRead: false,
    windowZoom: 0,
    whenClosed: 'ask',
    ...USUAL_SPONSORS,
    theme: 'system',
    wallpaperColours: false,
    notifications: true,
    sounds: true,
    notificationSound: 'two-lines',
    statusBar: true,
    sharePanel: true,
    copiedLinks: 'fill',
    onlyFreeConnection: false,
    proxy: 'system',
    onlyIPv4: false,
    severalPieces: true,
    untestedSites: true,
    presets: [...FIRST_PRESETS],
    defaultPreset: null,
    speedLimit: null,
    fileDetails: true,
    chapters: true,
    soundCover: 'whole',
    videoCover: false,
    subtitleLanguages: [],
    subtitleFormat: 'srt',
    embedSubtitles: false,
    keepTexts: true,
    ...USUAL_NAMING,
  })
})

// The phone app asks for them twice a second during a download. One reading once took 50 ms.
it('reads all settings quickly', () => {
  const store = new SettingsStore(database, DOWNLOADS)
  store.set(store.get())
  const start = performance.now()
  for (let i = 0; i < 200; i++) store.get()
  expect(performance.now() - start).toBeLessThan(1000)
})
