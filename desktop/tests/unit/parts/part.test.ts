import { expect, it } from 'vitest'
import type { Video } from '@shared/api'
import { detailsOfPart } from '@shared/backend/parts/cut-part'
import { chaptersIn } from '@shared/backend/parts/cuts'
import { cutSrt } from '@shared/backend/parts/cut-subtitles'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import { partInName, partText } from '@shared/facts/parts/part'
import { readTime, timeText } from '@shared/common/time-text'
import { qualityChoiceSchema, qualityName, withAvailableSound } from '@shared/facts/video/quality'
import type { Choices } from '@shared/ui/video/choices'
import { ofPart, partChoices, partsIn, toPieces, type Piece } from '@shared/ui/parts/part-choices'

it.each([
  ['1:02:03', 3723],
  ['2:05', 125],
  [' 90 ', 90],
  ['90:00', 5400],
  ['0:12.5', 12.5],
  ['1:00,25', 60.25],
  ['', undefined],
  ['1:75', undefined],
  ['1:75:00', undefined],
  ['1:2:3:4', undefined],
  ['-5', undefined],
  ['soon', undefined],
])('reads the time %j', (text, seconds) => expect(readTime(text)).toBe(seconds))

it('writes times back, for people and for the name of a file', () => {
  expect([0, 65, 3723, 12.5, 59.9996].map(timeText)).toEqual([
    ...['0:00', '1:05', '1:02:03', '0:12.5', '1:00'],
  ])
  expect(partText({ start: 65, end: null })).toBe('1:05 to the end')
  expect(partInName({ start: 65, end: 3723 })).toBe('1m05s to 1h02m03s')
  expect(partInName({ start: 0, end: null })).toBe('0m00s to end')
})

it('refuses a part that ends before it begins, also in what was saved', () => {
  const read = (part: object) => qualityChoiceSchema.safeParse({ kind: 'best', part }).success
  expect([read({ start: 5, end: 9 }), read({ start: 5, end: null })]).toEqual([true, true])
  expect([read({ start: 9, end: 5 }), read({ start: -1, end: 5 })]).toEqual([false, false])
})

it('names the part, and keeps it when the sound is another one', () => {
  const choice = { kind: 'best', container: 'mp4', part: { start: 65, end: 130 } } as const
  expect(qualityName(choice)).toBe('Best quality (MP4), 1:05 to 2:10')
  const onlySound = { hasPicture: false, audio: {}, audioM4a: null }
  expect(withAvailableSound(choice, onlySound)).toEqual({ kind: 'audio', part: choice.part })
})

const chapters = [
  { title: 'One', startSeconds: 0, endSeconds: 60 },
  { title: 'Two', startSeconds: 60, endSeconds: 100 },
]

it('counts the chapters from the beginning of the part', () => {
  expect(chaptersIn(chapters, [{ from: 50, to: 80 }])).toEqual([
    { title: 'One', startSeconds: 0, endSeconds: 10 },
    { title: 'Two', startSeconds: 10, endSeconds: 30 },
  ])
  // Only a trace of the chapter before.
  expect(chaptersIn(chapters, [{ from: 59.8, to: Infinity }])).toHaveLength(1)
})

it('expects only the share of the part of every size', () => {
  const formats = [{ format_id: '1', ext: 'mp4', filesize: 1000, tbr: 8 }]
  const details = { durationSeconds: 100, formats } as VideoDetails
  const part = detailsOfPart(details, { start: 75, end: null })
  expect(part.durationSeconds).toBe(25)
  expect(part.formats[0]).toMatchObject({ filesize: 250, filesize_approx: null, tbr: 8 })
  expect(detailsOfPart(details, undefined)).toBe(details)
})

it('cuts subtitles, and shortens the lines at its ends', () => {
  const text = [
    '1\r\n00:00:01,000 --> 00:00:04,000\r\nBefore',
    '2\r\n00:00:09,500 --> 00:00:11,000 X1:0\r\nAt the start\r\nof it',
    '3\r\n01:00:00,000 --> 01:00:02,000\r\nLong after',
    'no time',
  ].join('\r\n\r\n')
  expect(cutSrt(text, [{ from: 10, to: 20 }])).toBe(
    '1\n00:00:00,000 --> 00:00:01,000\nAt the start\nof it\n',
  )
  expect(cutSrt(text, [{ from: 3595.25, to: Infinity }])).toContain('00:00:04,750 --> 00:00:06,750')
  expect(cutSrt(text, [{ from: 20, to: 30 }])).toBe('')
})

const video = {
  id: 'abc',
  durationSeconds: 100.4,
  chapters,
  qualities: [{ resolution: 720, label: '720p', estimatedBytes: 1000 }],
  compatible: null,
  audio: { estimatedBytes: null },
  audioM4a: null,
  versions: [
    { id: '1', resolution: 720, estimatedBytes: 1000, leastBytes: 900, fits: [] as never[] },
  ],
} as unknown as Video

/** What the screens do with the choices, without a store. */
function choicesWith(pieces: Piece[], hasSeveral = true) {
  const choices = {
    ...{ quality: { kind: 'best' }, pieces, isExact: false },
    choosePieces: (next: Piece[]) => (choices.pieces = next),
    chooseExact: (isExact: boolean) => (choices.isExact = isExact),
  } as unknown as Choices
  return { choices, show: () => partChoices(video, choices, hasSeveral) }
}

it.each([
  [{ start: '1:10', end: '1:05' }, 'The end has to come after the start.', 'end'],
  [{ start: '1:40', end: '' }, 'This video ends at 1:40.', 'start'],
  [{ start: '0:10', end: '2:00' }, 'This video ends at 1:40.', 'end'],
  [{ start: 'x', end: '1:00' }, 'Write each time like 1:05 or 1:02:03.', 'start'],
  [{ start: '', end: '1:00' }, 'Write each time like 1:05 or 1:02:03.', 'start'],
  [{ start: 'x', end: 'y' }, 'Write each time like 1:05 or 1:02:03.', 'both'],
])('says what is wrong with %j', (piece, problem, place) => {
  const { choices, show } = choicesWith([piece])
  expect(partsIn(choices, 100.4)).toEqual({ parts: [], problem })
  expect(show()).toMatchObject({ problem, text: problem, summary: null, range: null, add: null })
  expect(show().pieces[0]).toMatchObject({
    startProblem: place === 'end' ? null : problem,
    endProblem: place === 'start' ? null : problem,
  })
})

it('begins with the whole video, and takes the end as the end', () => {
  const { choices, show } = choicesWith([])
  expect(show()).toMatchObject({ text: 'Whole video', summary: null, problem: null })
  expect(show().pieces[0]).toMatchObject({ start: '0:00', end: '1:40', remove: null })
  show().pieces[0]!.changeStart('1:00')
  expect(partsIn(choices, 100.4).parts).toEqual([{ start: 60, end: null }])
  expect(show()).toMatchObject({ text: '1:00 to the end', summary: '0:40 of 1:40' })
  show().pieces[0]!.changeStart('0:00')
  expect(partsIn(choices, 100.4)).toEqual({ parts: [], problem: null })
})

it('takes several chapters and one more part', () => {
  const { choices, show } = choicesWith([])
  show().chapters[1]!.toggle()
  expect(show()).toMatchObject({ text: 'Two', summary: '0:40 of 1:40' })
  show().chapters[0]!.toggle()
  expect(choices.pieces.map(({ title }) => title)).toEqual(['One', 'Two'])
  expect(show()).toMatchObject({ text: '2 parts', summary: '2 parts, 1:40 of 1:40', range: null })
  show().add!()
  show().pieces[2]!.changeStart('0:30')
  expect(show().pieces.map(({ name }) => name)).toEqual(['One', 'Two', 'Part 3'])
  show().exact!.choose(true)
  expect(partsIn(choices, 100.4).parts[2]).toEqual({ start: 30, end: null, isExact: true })
  show().pieces[2]!.remove!()
  show().chapters[0]!.toggle()
  // With another end, it is not the chapter any more.
  show().pieces[0]!.changeEnd('1:30')
  expect(choices.pieces).toEqual([{ start: '1:00', end: '1:30' }])
  expect(show().chapters.map(({ isChosen }) => isChosen)).toEqual([false, false])
})

it('stays one part for a video in the queue', () => {
  const { choices, show } = choicesWith(toPieces({ start: 5, end: null }), false)
  expect(show()).toMatchObject({ add: null, text: '0:05 to the end' })
  for (const chapter of show().chapters) chapter.toggle()
  expect(choices.pieces).toHaveLength(1)
})

it('drags the ends, and keeps a second between them', () => {
  const { choices, show } = choicesWith([])
  show().range!.moveStart(40.4)
  show().range!.moveEnd(10)
  expect(choices.pieces).toEqual([{ start: '0:40', end: '0:41' }])
  show().range!.moveStart(-5)
  expect(show().range).toMatchObject({ from: 0, to: 41, seconds: 100 })
})

it('shows the sizes of the longest part', () => {
  const pieces = [
    { start: '0:00', end: '0:10.04' },
    { start: '0:20', end: '0:40.08' },
  ]
  const shown = ofPart(video, { pieces, isExact: false })
  expect(shown.qualities[0]!.estimatedBytes).toBe(200)
  expect(shown.versions![0]).toMatchObject({ estimatedBytes: 200, leastBytes: 180 })
  expect(shown.audio).toEqual({ estimatedBytes: null })
  expect(ofPart(video, { pieces: [], isExact: true })).toBe(video)
})
