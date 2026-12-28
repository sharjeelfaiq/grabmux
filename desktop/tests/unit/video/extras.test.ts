import { expect, it, vi } from 'vitest'
import type { Video } from '@shared/api'
import {
  qualityChoiceSchema,
  qualityName,
  withAvailableSound,
  ONLY_SOUND,
} from '@shared/facts/video/quality'
import { videoForPage } from '@shared/backend/video/video-for-page'
import { sampleDetails } from '../samples'

vi.stubGlobal('grabmux', {
  onDownloadEvent: () => {},
  onQueue: () => {},
  onBotCheck: () => {},
  onKeptLists: () => {},
})
const { useVideoStore } = await import('@shared/ui/video/video-store')
const { chosenIn, toChoices } = await import('@shared/ui/video/choices')
const { videoOptions } = await import('@shared/ui/video/video-options')
const { extraChoices, generalSubtitles, hasNothing, isAlone } =
  await import('@shared/ui/video/extra-choices')

const video: Video = videoForPage(sampleDetails('4k'), false)
const store = () => useVideoStore.getState()
const ALONE = 'Only these files, without the video'
const choices = () => extraChoices({ choices: store(), video })
/** What the lines behind Options say. */
const options = (about: Video) =>
  Object.fromEntries(
    videoOptions(about, store(), { hasSubtitles: true, hasSeveralParts: true }).rows.map(
      ({ step, value }) => [step, value],
    ),
  )
const rows = () => choices().rows.map(({ name }) => name)
const toggle = (wanted: string) =>
  choices()
    .rows.find(({ name }) => name === wanted)!
    .toggle()

it('saves a picture beside the video, or alone', () => {
  store().chooseQuality({ kind: 'resolution', resolution: 1080 })
  expect(choices()).toMatchObject({ text: null, aloneText: null })
  expect(rows()).not.toContain(ALONE)
  toggle('Preview picture')
  expect(choices().text).toBe('preview picture')
  const beside = chosenIn(store(), video).quality
  expect(beside).toMatchObject({ kind: 'resolution', resolution: 1080, extras: ['picture'] })
  expect(qualityName(beside)).toBe('1080p (MP4), with preview picture')

  toggle(ALONE)
  const alone = chosenIn(store(), video)
  expect(alone).toEqual({ quality: { kind: 'files', extras: ['picture'] } })
  expect(qualityName(alone.quality)).toBe('Only preview picture')
  expect(choices().aloneText).toBe('Grabmux saves only the preview picture, without the video.')
  // The resolution is still there when the user wants the video after all.
  choices().withVideo.choose()
  expect(chosenIn(store(), video).quality).toEqual(beside)
  // Without the last file, there would be nothing to save, and the user can take that back.
  toggle(ALONE)
  toggle('Preview picture')
  expect(hasNothing(store())).toBe(true)
  toggle(ALONE)
  expect(chosenIn(store(), video).quality.kind).toBe('resolution')
})

it('offers only the files without the video, and always records a stream', () => {
  store().chooseWithoutVideo(false)
  store().chooseExtras(['picture'])
  expect(options(video)).toMatchObject({ type: 'MP4', extras: 'preview picture' })
  store().chooseWithoutVideo(true)
  expect(options(video).extras).toBe('preview picture')
  for (const line of ['type', 'size', 'part', 'split', 'sound'])
    expect(options(video)).not.toHaveProperty(line)
  const live = { ...video, isLive: true } as const
  expect(isAlone(store(), live)).toBe(false)
  expect(chosenIn(store(), live).quality).toEqual({
    kind: 'resolution',
    resolution: 1080,
    container: 'mp4',
  })
})

it('shows a choice from before again', () => {
  const alone = { quality: { kind: 'files', extras: ['picture'] } } as const
  const choice = { quality: qualityChoiceSchema.parse(alone.quality) }
  expect(toChoices(choice, video)).toMatchObject({ extras: ['picture'], isWithoutVideo: true })
})

it('keeps the picture for a video that lacks the chosen sound', () => {
  const m4a = { kind: 'audio', format: 'm4a', extras: ['picture' as const] } satisfies object
  const without = { ...ONLY_SOUND, audioM4a: null }
  const quality = qualityChoiceSchema.parse(m4a)
  expect(withAvailableSound(quality, without)).toEqual({ kind: 'audio', extras: ['picture'] })
})

it('refuses files that it does not know, and an empty list', () => {
  for (const extras of [[], ['cookies']]) {
    expect(qualityChoiceSchema.safeParse({ kind: 'files', extras }).success).toBe(false)
  }
})

const english = { id: 'en', name: 'English', isAutomatic: false }
const german = { id: 'de-DE', name: 'German', isAutomatic: true }

it('saves only subtitles, in a language that the video has', () => {
  const spoken = { ...video, subtitles: [english, german] }
  store().startWith(null, { video: spoken })
  const row = () => extraChoices({ choices: store(), video: spoken }).rows[0]!
  expect(row()).toMatchObject({ name: 'Subtitles', isChosen: false })
  store().chooseWithoutVideo(true)
  expect(extraChoices({ choices: store(), video: spoken }).aloneText).toBe(
    'Nothing is chosen yet. Choose something under Options, or save the video.',
  )
  // Several videos have a button of their own for this.
  expect(extraChoices({ choices: store() }).aloneText).toBe(
    'Nothing is chosen yet. Choose something under Extra files, or save the video.',
  )
  row().toggle()
  store().chooseLanguage('de-DE', true)
  store().chooseFormat('txt')
  // There is no file that they could be put into.
  store().chooseEmbed(true)
  const alone = chosenIn(store(), spoken)
  expect(alone).toEqual({
    quality: { kind: 'files', hasSubtitles: true },
    subtitles: { languages: ['en', 'de-DE'], embed: false, format: 'txt' },
  })
  expect(qualityName(alone.quality)).toBe('Only subtitles')
  expect(toChoices(alone, spoken)).toMatchObject({
    ...{ languages: ['en', 'de-DE'], isWithoutVideo: true, subtitleFormat: 'txt' },
  })
  store().chooseExtras(['picture'])
  expect(qualityName(chosenIn(store(), spoken).quality)).toBe('Only subtitles, preview picture')
  expect(extraChoices({ choices: store(), video: spoken }).aloneText).toBe(
    'Grabmux saves only the subtitles and the preview picture, without the video.',
  )
})

it('says before anything starts that a video has no subtitles', () => {
  store().startWith(null, { video })
  store().chooseWithoutVideo(true)
  store().chooseExtras([])
  expect(rows()).not.toContain('Subtitles')
  expect(hasNothing(store())).toBe(true)
  expect(choices().aloneText).toBe(
    'This video has no subtitles. Choose something else under Options, or save the video.',
  )
})

it('takes no subtitles from Settings for a preset of the picture alone', () => {
  const subtitles = { languages: ['en'], embed: false }
  const choice = { quality: { kind: 'files' as const, extras: ['picture' as const] }, subtitles }
  expect(toChoices(choice).languages).toEqual([])
})

it('offers a language and a type for the subtitles of several videos', () => {
  store().startWith(null)
  store().chooseEmbed(false)
  expect(generalSubtitles(store(), null)).toBeNull()
  const general = () => extraChoices({ choices: store() })
  general().rows[0]!.toggle()
  const { language, isAsked } = generalSubtitles(store(), null)!
  expect(language.value).toBe('en')
  expect(isAsked).toBe(true)
  language.choose('de')
  expect(store().languages).toEqual(['de'])
  expect(general().text).toBe('subtitles')
})
