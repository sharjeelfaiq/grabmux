import { beforeEach, expect, it, vi } from 'vitest'
import type { Video } from '@shared/api'
import { HistoryStore } from '@shared/backend/database/history'
import { planSplit, shareOf } from '@shared/backend/parts/split-video'
import { qualityChoiceSchema, qualityName, type QualityChoice } from '@shared/facts/video/quality'
import { openDatabase } from '../../../src/main/database/open-database'

vi.stubGlobal('grabmux', {
  onDownloadEvent: () => undefined,
  onQueueChange: () => undefined,
  onSettingsChange: () => undefined,
})
const { chosenIn, toChoices } = await import('@shared/ui/video/choices')
const { toGeneralChoices } = await import('@shared/ui/video/choices-again')
const { useVideoStore } = await import('@shared/ui/video/video-store')
const { splitChoices, splitIn } = await import('@shared/ui/parts/split-choices')
const { videoOptions } = await import('@shared/ui/video/video-options')

const chapters = [
  { title: 'Intro', startSeconds: 0, endSeconds: 10 },
  { title: 'Song', startSeconds: 10, endSeconds: 70 },
  { title: 'End', startSeconds: 70, endSeconds: 100 },
]
const quality = { resolution: 1080, label: '1080p', estimatedBytes: null }
const video: Video = {
  ...{ id: 'kites_00001', title: 'Kites', channel: null, durationSeconds: 100 },
  ...{ thumbnailUrl: null, hasPicture: true, qualities: [quality], compatible: quality },
  ...{ isPartlyProtected: false, heldBack: null, chapters, subtitles: [] },
  ...{ audio: null, audioM4a: null },
}
const store = () => useVideoStore.getState()
const choices = () => splitChoices(video, store())!
/** What the lines behind Options say. */
const options = (about: Video) =>
  Object.fromEntries(
    videoOptions(about, store(), { hasSubtitles: true, hasSeveralParts: true }).rows.map(
      ({ step, value }) => [step, value],
    ),
  )
beforeEach(() =>
  useVideoStore.setState({ quality: { kind: 'best' }, pieces: [], split: null, isExact: false }),
)

it('is offered only for a video with several chapters', () => {
  const single = { ...video, chapters: chapters.slice(0, 1) }
  expect(splitChoices(single, store())).toBeNull()
  useVideoStore.setState({ split: {} })
  expect(chosenIn(store(), single).quality.split).toBeUndefined()
  expect(chosenIn(store(), video).quality.split).toEqual({})
})

it('takes all chapters at first, leaves some out, and adds the whole video', () => {
  choices().turn(true)
  expect(choices().summary).toBe('Saves 3 files.')
  choices().chapters[0]!.toggle()
  choices().keepWhole()
  expect(chosenIn(store(), video).quality.split).toEqual({ without: [0], keepsWhole: true })
  expect(splitIn(video, store())).toEqual({ files: 3, times: 1.9, problem: null })
  choices().chapters[0]!.toggle()
  expect(choices().chapters.every(({ isChosen }) => isChosen)).toBe(true)
  choices().turn(false)
  expect(chosenIn(store(), video).quality).toEqual({ kind: 'best', container: 'mp4' })
})

it('says that at least one chapter is needed', () => {
  choices().turn(true)
  for (const index of [0, 1, 2]) choices().chapters[index]!.toggle()
  expect(choices()).toMatchObject({ problem: 'Choose at least one chapter.', summary: null })
})

it('is not combined with a part of the video', () => {
  store().choosePieces([{ start: '0:05', end: '0:10' }])
  choices().turn(true)
  expect(store().pieces).toEqual([])
  store().choosePieces([{ start: '0:05', end: '0:10' }])
  expect(store().split).toBeNull()
})

it('is offered for sound too, where no picture has a type or a size', () => {
  useVideoStore.setState({ quality: { kind: 'audio' }, split: {} })
  expect(options(video).split).toBe('3 files')
  expect(options(video)).not.toHaveProperty('type')
  expect(options(video)).not.toHaveProperty('size')
  expect(options({ ...video, chapters: [] })).not.toHaveProperty('split')
})

it('stays when a choice is shown again, but not for several videos', () => {
  const split = { without: [10] }
  const choice = { quality: { kind: 'best', container: 'mp4', split } } as const
  expect(toChoices(choice, video).split).toEqual(split)
  expect(toGeneralChoices(choice).split).toBeNull()
  useVideoStore.setState(toChoices(choice))
  // The video of this one is not read yet.
  expect(chosenIn(store(), null).quality.split).toEqual(split)
})

it('has a name, and is read back from the queue', () => {
  const choice: QualityChoice = { kind: 'audio', split: { without: [1.5], keepsWhole: true } }
  expect(qualityChoiceSchema.parse(JSON.parse(JSON.stringify(choice)))).toEqual(choice)
  expect(qualityName(choice)).toBe('Audio only, one file for each chapter')
})

it('numbers the chapters by their place in the video', () => {
  const plan = planSplit({ chapters }, { without: [0] })
  expect(plan?.chapters.map(({ number }) => number)).toEqual(['02', '03'])
  expect(shareOf(plan!, 100)).toBe(0.9)
  const many = Array.from({ length: 120 }, (_, i) => ({ ...chapters[0]!, startSeconds: i }))
  expect(planSplit({ chapters: many }, {})?.chapters[0]?.number).toBe('001')
  expect(planSplit({ chapters }, { without: [0, 10, 70] })).toBeUndefined()
  expect(planSplit({ chapters: [] }, {})).toBeUndefined()
})

it('is one entry in the history, also after it was taken out and brought back', () => {
  const history = new HistoryStore(openDatabase(':memory:'))
  const files = [
    { title: 'Intro', file: 'a.mp3' },
    { title: 'Song', file: 'b.mp3' },
  ]
  history.add(video, { kind: 'audio', split: {} }, 'a.mp3', files)
  history.add({ ...video, id: 'plain_00001' }, { kind: 'best' }, 'c.mp4')
  expect(history.list().map((item) => item.files)).toEqual([undefined, files])
  history.restore(history.remove())
  expect(history.list().map((item) => item.files)).toEqual([undefined, files])
})
