import { expect, it } from 'vitest'
import { paragraphsIn } from '@shared/backend/text/paragraphs'
import { markWords } from '@shared/facts/search/find-words'
import { firstTrack, paragraphsWith, plainTextOf } from '@shared/facts/text/video-text'

const real = (id: string) => ({ id, name: id, isAutomatic: false })
const automatic = (id: string) => ({ id, name: id, isAutomatic: true })

const time = (seconds: number) =>
  new Date(seconds * 1000).toISOString().slice(11, 23).replace('.', ',')
/** Each line with its beginning and its end. */
const srt = (...lines: [from: number, to: number, words: string][]) =>
  lines
    .map(([from, to, words], i) => `${i + 1}\n${time(from)} --> ${time(to)}\n${words}\n`)
    .join('\n')

it('begins with the language of the user, or with the one that is spoken', () => {
  const idOf = (tracks: ReturnType<typeof real>[], languages: string[] = []) =>
    firstTrack(tracks, languages)?.id
  expect(idOf([real('de'), real('en'), automatic('en-orig')], ['de'])).toBe('de')
  // Real subtitles are better than automatic captions in the same language.
  expect(idOf([real('de'), real('hi'), automatic('hi-orig')])).toBe('hi')
  expect(idOf([real('de'), automatic('hi-orig')])).toBe('hi-orig')
  expect(idOf([real('de'), automatic('hi-orig')], ['fr'])).toBe('hi-orig')
  expect(idOf([real('de'), real('eng-US')])).toBe('eng-US')
  expect(idOf([real('de'), real('fr')])).toBe('de')
  expect(idOf([])).toBeUndefined()
})

it('joins lines to paragraphs that know when they begin', () => {
  const text = srt([1, 3, 'The kites'], [3, 5, 'are back.'], [12, 14, 'They nest\nin oaks.'])
  expect(paragraphsIn(text, false)).toEqual([
    {
      seconds: 1,
      text: 'The kites are back.',
      lines: [
        { at: 0, seconds: 1 },
        { at: 10, seconds: 3 },
      ],
    },
    { seconds: 12, text: 'They nest in oaks.', lines: [{ at: 0, seconds: 12 }] },
  ])
})

it('ends a long paragraph with a sentence, and one without sentences too', () => {
  const lines = (words: (i: number) => string) =>
    Array.from({ length: 100 }, (_, i) => [i, i + 1, words(i)] as [number, number, string])
  const spoken = paragraphsIn(srt(...lines((i) => `line number ${i}${i % 4 ? '' : '.'}`)), false)
  expect(spoken.length).toBeGreaterThan(3)
  for (const { text } of spoken.slice(0, -1)) expect(text).toMatch(/\.$/)
  const captions = paragraphsIn(srt(...lines((i) => `line number ${i}`)), true)
  expect(captions.length).toBeGreaterThan(1)
  for (const { text } of captions) expect(text.length).toBeLessThan(640)
  // Nothing is lost.
  expect(captions.map(({ text }) => text).join(' ')).toBe(
    lines((i) => `line number ${i}`)
      .map(([, , words]) => words)
      .join(' '),
  )
})

it('says each line of automatic captions once', () => {
  const rolling = srt(
    [0, 2, ' \nred kites'],
    [2, 2.01, 'red kites'],
    [2.01, 4, 'red kites\ncame back'],
  )
  expect(paragraphsIn(rolling, true)).toMatchObject([{ seconds: 0, text: 'red kites came back' }])
})

it('puts no spaces into languages without them', () => {
  expect(
    paragraphsIn(srt([0, 1, '你好'], [1, 2, '世界 one'], [2, 3, 'two 你']), false),
  ).toMatchObject([{ seconds: 0, text: '你好世界 one two 你' }])
  // Korean has them.
  expect(paragraphsIn(srt([0, 1, '안녕'], [1, 2, '세계']), false)[0]!.text).toBe('안녕 세계')
})

it('stays quick with the text of ten hours', () => {
  const long = srt(
    ...Array.from(
      { length: 20_000 },
      (_, i) => [i * 1.8, i * 1.8 + 1.8, `these are the words ${i}`] as [number, number, string],
    ),
  )
  const start = performance.now()
  const paragraphs = paragraphsIn(long, true)
  expect(performance.now() - start).toBeLessThan(3000)
  expect(paragraphs.at(-1)!.seconds).toBeGreaterThan(35_000)
})

it('finds words as they are written, whatever the size of their letters', () => {
  const all = [
    { seconds: 0, text: 'Red kites (Milvus) nest here.' },
    { seconds: 9, text: 'ÜBER the hills, a kite.' },
  ]
  expect(paragraphsWith(all, ' KITE ')).toEqual(all)
  expect(paragraphsWith(all, 'über')).toEqual([all[1]])
  // Signs mean only themselves.
  expect(paragraphsWith(all, '(milvus)')).toEqual([all[0]])
  expect(paragraphsWith(all, '.*')).toEqual([])
  expect(paragraphsWith(all, '  ')).toEqual(all)
  expect(markWords('Red kites, one kite', 'kite')).toEqual(['Red ', 'kite', 's, one ', 'kite', ''])
  expect(markWords('Red kites', ' ')).toEqual(['Red kites'])
  expect(plainTextOf(all)).toBe('Red kites (Milvus) nest here.\n\nÜBER the hills, a kite.\n')
})

it('finds several words in any order, and what stands in quotation marks only like this', () => {
  const all = [
    { seconds: 0, text: 'The café opens' },
    { seconds: 9, text: 'at eight in the morning. The café is small.' },
    { seconds: 20, text: 'It closes at six.' },
  ]
  expect(paragraphsWith(all, 'small CAFE')).toEqual([all[1]])
  // A sentence can go on in the next paragraph.
  expect(paragraphsWith(all, '"opens at eight"')).toEqual([all[0]])
  expect(paragraphsWith(all, '"eight opens"')).toEqual([])
  expect(markWords(all[1]!.text, 'small cafe')).toEqual([
    'at eight in the morning. The ',
    'café',
    ' is ',
    'small',
    '.',
  ])
  expect(markWords('kitekite', 'kite ekit')).toEqual(['', 'kitekite', ''])
  // Letters that become longer or shorter without their signs keep their places.
  expect(markWords('ﬁne ﬁre, مَرْحَبًا بِكُمْ', 'fire مرحبا')).toEqual([
    'ﬁne ',
    'ﬁre',
    ', ',
    'مَرْحَبًا',
    ' بِكُمْ',
  ])
})
