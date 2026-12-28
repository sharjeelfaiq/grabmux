import { beforeEach, expect, it, vi } from 'vitest'
import type { GrabmuxApi, SettingsReply, Video } from '@shared/api'
import {
  choiceOf,
  FIRST_PRESETS,
  MAX_PRESETS,
  presetText,
  type Preset,
} from '@shared/facts/video/preset'

const setSettings = vi.fn<GrabmuxApi['setSettings']>()
vi.stubGlobal(
  'grabmux',
  new Proxy(
    { setSettings },
    {
      get: (known, name) =>
        name === 'setSettings' ? known.setSettings : () => new Promise(() => undefined),
    },
  ),
)
const { useAppStore } = await import('@shared/ui/app/app-store')
const { chosenIn } = await import('@shared/ui/video/choices')
const { subtitlesText } = await import('@shared/ui/text/subtitle-choices')
const { defaultChoices, presetNotes, savePreset } = await import('@shared/ui/video/preset-choices')
const { usePresetStore } = await import('@shared/ui/video/preset-store')
const { useVideoStore } = await import('@shared/ui/video/video-store')

const start = {
  presets: [...FIRST_PRESETS],
  defaultPreset: null,
  defaultQuality: { kind: 'best' },
  defaultContainer: 'mp4',
  subtitleLanguages: ['en'],
  embedSubtitles: false,
  subtitleFormat: 'srt',
} as unknown as SettingsReply
const settings = () => useAppStore.getState().settings!
const store = () => useVideoStore.getState()
const names = () => settings().presets.map(({ name }) => name)

const resolution = (height: number) => ({
  ...{ resolution: height, label: `${height}p`, estimatedBytes: null },
})
const track = (id: string, name: string) => ({ id, name, isAutomatic: false })
const video = {
  id: 'kites_00001',
  ...{ title: 'Red kites', channel: null, durationSeconds: 60, thumbnailUrl: null },
  hasPicture: true,
  qualities: [resolution(1080), resolution(360)],
  ...{ isPartlyProtected: false, heldBack: null, compatible: null },
  chapters: [
    { title: 'One', startSeconds: 0, endSeconds: 30 },
    { title: 'Two', startSeconds: 30, endSeconds: 60 },
  ],
  audio: { estimatedBytes: null },
  audioM4a: null,
  subtitles: [track('en-US', 'English (US)'), track('de', 'German')],
} satisfies Video
const plain: Video = { ...video, chapters: [], subtitles: [] }

const car: Preset = {
  id: 'car',
  name: 'For the car',
  quality: {
    ...{ kind: 'resolution', resolution: 720, container: 'webm', maxMb: 50 },
    ...{ picture: { codec: 'vp9' }, sounds: ['fr'], split: {}, keepsSponsors: true },
  },
  subtitles: { languages: ['de', 'fr'], embed: true, format: 'vtt' },
}

beforeEach(() => {
  setSettings.mockReset()
  setSettings.mockImplementation((change) =>
    Promise.resolve({ ...settings(), ...change } as SettingsReply),
  )
  useAppStore.setState({ settings: start })
  useVideoStore.setState({ pieces: [], isExact: false, limit: null })
  store().startWith(null, { video })
})

it('begins with the usual choices, and a preset replaces all of them', () => {
  expect(store()).toMatchObject({ preset: null, isChanged: false, languages: ['en-US'] })
  expect(chosenIn(store(), video).quality).toEqual({ kind: 'best', container: 'mp4' })
  useAppStore.setState({ settings: { ...start, presets: [...start.presets, car] } })
  store().startWith(car, { video })
  expect(store()).toMatchObject({ preset: 'car', isChanged: false })
  // The video has no French, and only the wish for the sound has to stay for later.
  expect(chosenIn(store(), video)).toEqual({
    quality: car.quality,
    subtitles: { languages: ['de'], embed: true, format: 'vtt' },
  })
  expect(subtitlesText(video, store())).toBe('German, no French')
  store().startWith(null, { video })
  expect(chosenIn(store(), video).quality).toEqual({ kind: 'best', container: 'mp4' })
  expect(subtitlesText(video, store())).toBe('English (US)')
})

it('still knows the preset when a video is opened again', () => {
  useAppStore.setState({ settings: { ...start, presets: [...start.presets, car] } })
  for (const preset of [null, ...settings().presets.slice(1)]) {
    store().startWith(preset, { video })
    store().showVideo(video, chosenIn(store(), video))
    expect(store()).toMatchObject({ preset: preset?.id ?? null, isChanged: false })
  }
  store().chooseFormat('ass')
  store().showVideo(video, chosenIn(store(), video))
  expect(store()).toMatchObject({ preset: null, isChanged: true, subtitleFormat: 'ass' })
})

it('says what is used if a video lacks something', () => {
  useAppStore.setState({ settings: { ...start, presets: [...start.presets, car] } })
  store().startWith(car, { video: plain })
  expect(presetNotes(plain, store())).toEqual([
    'This video has no chapters, so it is saved as one file.',
    'This video has no French sound. Grabmux uses its usual sound.',
    'WebM cannot hold this video as it is. Grabmux will save it as MKV.',
  ])
  store().chooseSounds([])
  expect(presetNotes(plain, store())).toEqual([])
  store().startWith(FIRST_PRESETS[0]!, { video: plain })
  expect(presetNotes(plain, store())).toEqual([])
})

it('keeps a part that was chosen, unless the preset splits the video', () => {
  const pieces = [{ start: '0:10', end: '0:20' }]
  store().choosePieces(pieces as never)
  expect(store().isChanged).toBe(false)
  store().startWith(FIRST_PRESETS[1]!, { video })
  expect(store().pieces).toEqual(pieces)
  expect(chosenIn(store(), video).quality).toMatchObject({ kind: 'audio', part: { start: 10 } })
  store().startWith(car, { video })
  expect(store().pieces).toEqual([])
})

it('saves what is of use for other videos too', async () => {
  store().chooseQuality({ kind: 'resolution', resolution: 1080 })
  store().choosePicture({ codec: 'av1', version: '399' })
  store().chooseSplit({ without: [30], keepsWhole: true })
  store().chooseLanguage('de', true)
  store().chooseFormat('ass')
  expect(store().isChanged).toBe(true)
  expect(await savePreset(store(), ' Trips ')).toBeNull()
  expect(settings().presets.at(-1)).toEqual({
    id: expect.stringMatching(/^own-\w+$/) as string,
    name: 'Trips',
    quality: {
      ...{ kind: 'resolution', resolution: 1080, container: 'mp4', picture: { codec: 'av1' } },
      split: { keepsWhole: true },
    },
    subtitles: { languages: ['en', 'de'], embed: false, format: 'ass' },
  })
  expect(store()).toMatchObject({ preset: settings().presets.at(-1)!.id, isChanged: false })

  // The same name again changes this one.
  store().chooseQuality({ kind: 'audio' })
  await savePreset(store(), 'trips')
  expect(names()).toEqual(['Best video', 'Music', 'Small file', 'trips'])
  expect(settings().presets.at(-1)?.quality.kind).toBe('audio')
})

it('says so when a preset could not be saved', async () => {
  setSettings.mockRejectedValueOnce(new Error('The drive is full'))
  expect(await savePreset(store(), 'Trips')).toMatch(/could not be saved/)
  const many = Array.from({ length: MAX_PRESETS }, (_, id) => ({
    ...car,
    id: `${id}`,
    name: `${id}`,
  }))
  useAppStore.setState({ settings: { ...start, presets: many } })
  expect(await savePreset(store(), 'Trips')).toMatch(/up to 20 presets/)
  expect(names()).toHaveLength(MAX_PRESETS)
})

it('renames, changes and deletes them, and brings the first ones back', async () => {
  const panel = () => usePresetStore.getState()
  const [best, music] = FIRST_PRESETS
  panel().open(best!)
  panel().rename('music')
  await panel().save()
  expect(panel().problem).toBe('Another preset has this name.')
  panel().rename('All of it')
  await panel().save()
  // The file type is still the one from Settings.
  expect(settings().presets[0]).toEqual({ ...best, name: 'All of it' })

  defaultChoices(settings()).choose('preset-music')
  await vi.waitFor(() => expect(settings().defaultPreset).toBe('music'))
  expect(defaultChoices(settings()).value).toBe('preset-music')
  panel().open(music!)
  panel().chooseQuality({ kind: 'audio' })
  await panel().save()
  expect(choiceOf(settings()).quality).toEqual({ kind: 'audio' })
  panel().open(settings().presets[1]!)
  await panel().remove()
  expect(settings()).toMatchObject({ defaultPreset: null })
  expect(names()).toEqual(['All of it', 'Small file'])
  await panel().bringBack()
  expect(names()).toEqual(['Music', 'All of it', 'Small file'])
})

it('uses a default preset until the user picks a quality again', async () => {
  useAppStore.setState({ settings: { ...start, defaultPreset: 'small' } })
  store().startWith(null, { video })
  expect(store()).toMatchObject({ preset: 'small', isChanged: false })
  expect(store().quality).toMatchObject({ kind: 'resolution', resolution: 480 })
  defaultChoices(settings()).choose('1080')
  await vi.waitFor(() => expect(settings().defaultPreset).toBeNull())
  expect(settings().defaultQuality).toEqual({ kind: 'resolution', resolution: 1080 })
})

it('describes a preset in words', () => {
  expect(FIRST_PRESETS.map(presetText)).toEqual(['Best quality', 'Audio only (MP3, high)', '480p'])
  expect(presetText(car)).toBe(
    '720p (WebM, VP9, up to 50 MB), French sound, one file for each chapter, German and French subtitles',
  )
})
