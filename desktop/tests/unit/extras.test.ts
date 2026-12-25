import { expect, it, vi } from 'vitest'
import type { Video } from '@shared/api'
import { qualityChoiceSchema, qualityName, withAvailableSound, ONLY_SOUND } from '@shared/quality'
import { videoForPage } from '@shared/backend/reading/video-for-page'
import { sampleDetails } from './samples'

vi.stubGlobal('grabmux', {
  onDownloadEvent: () => {},
  onQueue: () => {},
  onBotCheck: () => {},
  onKeptLists: () => {},
})
const { useVideoStore } = await import('@shared/ui/video-store')
const { chosenIn, toChoices } = await import('@shared/ui/choices')
const { moreText } = await import('@shared/ui/split-choices')
const { extraChoices, isAlone } = await import('@shared/ui/extra-choices')

const video: Video = videoForPage(sampleDetails('4k'), false)
const store = () => useVideoStore.getState()
const choices = () => extraChoices(store())

it('saves a picture beside the video, or alone', () => {
  store().chooseQuality({ kind: 'resolution', resolution: 1080 })
  expect(choices()).toMatchObject({ alone: null, text: null, aloneText: null })
  choices().rows[0]!.toggle()
  expect(choices().text).toBe('preview picture')
  const beside = chosenIn(store(), video).quality
  expect(beside).toMatchObject({ kind: 'resolution', resolution: 1080, extras: ['picture'] })
  expect(qualityName(beside)).toBe('1080p (MP4), with preview picture')

  choices().alone!.toggle()
  const alone = chosenIn(store(), video)
  expect(alone).toEqual({ quality: { kind: 'files', extras: ['picture'] } })
  expect(qualityName(alone.quality)).toBe('Only preview picture')
  expect(choices().aloneText).toBe('Grabmux saves only the preview picture, without the video.')
  // The resolution is still there when the user wants the video after all.
  choices().withVideo.choose()
  expect(chosenIn(store(), video).quality).toEqual(beside)
  // Without the last file, there is always a video.
  choices().alone!.toggle()
  choices().rows[0]!.toggle()
  expect(chosenIn(store(), video).quality.kind).toBe('resolution')
})

it('names only the files in the row of more choices, and always records a stream', () => {
  store().chooseExtras(['picture'])
  expect(moreText(video, store(), 'MP4')).toBe('MP4, preview picture')
  store().chooseWithoutVideo(true)
  expect(moreText(video, store(), 'MP4')).toBe('preview picture')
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
