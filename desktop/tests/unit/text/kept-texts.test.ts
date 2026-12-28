import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { TextStore } from '@shared/backend/database/texts'
import { paragraphsIn } from '@shared/backend/text/paragraphs'
import { searchTexts } from '@shared/backend/text/search-texts'
import type { FileCuts } from '@shared/facts/parts/place-in-file'
import type { QualityChoice } from '@shared/facts/video/quality'
import { databaseFiles, openDatabase, textsIn } from '../../../src/main/database/open-database'

let folder: string
let file: string
let history: HistoryStore
let settings: SettingsStore
let texts: TextStore
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-texts-'))
  file = join(folder, 'texts.db')
  const database = openDatabase(':memory:')
  history = new HistoryStore(database)
  settings = new SettingsStore(database, folder)
  texts = new TextStore(textsIn(file))
})
afterEach(() => {
  texts.close()
  rmSync(folder, { recursive: true, force: true })
})

const time = (seconds: number) =>
  new Date(seconds * 1000).toISOString().slice(11, 23).replace('.', ',')
/** Each line is said for three seconds, one after the other. */
const srt = (lines: readonly string[]) =>
  lines.map((line, i) => `${i + 1}\n${time(i * 3)} --> ${time(i * 3 + 3)}\n${line}\n`).join('\n')

const KEPT = { id: 'en', name: 'English', isAutomatic: false }
interface Saved {
  id: string
  lines: readonly string[]
  isAutomatic?: boolean
  quality?: QualityChoice
  cuts?: FileCuts | 'unknown'
  files?: { title: string; file: string }[]
}
function save({ id, lines, isAutomatic = false, quality, cuts = [null], files }: Saved): number {
  const track = { ...KEPT, isAutomatic }
  const paragraphs = paragraphsIn(srt(lines), isAutomatic)
  texts.put(id, { title: id, tracks: [track], track, paragraphs })
  const video = { id, title: id, durationSeconds: lines.length * 3 }
  const at = new Date(Date.UTC(2026, 0, history.count + 1))
  const known = cuts === 'unknown' ? undefined : cuts
  return history.add(video, quality ?? { kind: 'best' }, `C:\\${id}.mp4`, files, at, known)
}
const find = (words: string) => searchTexts({ history, texts, settings }, words)
/** The numbers of the saved videos that were found. */
const ids = (words: string) => find(words).map(({ id }) => id)

it('finds words in what is said, with their second and the text around them', () => {
  const kites = save({
    id: 'kites',
    lines: ['Hello and welcome.', 'The red kites came back.', 'They nest in oaks.'],
  })
  save({ id: 'bread', lines: ['Knead the dough for ten minutes.'] })
  expect(find('kites')).toEqual([
    {
      id: kites,
      isAutomatic: false,
      more: 0,
      places: [
        {
          id: kites,
          seconds: 3,
          at: { index: 0, seconds: 3 },
          text: 'Hello and welcome. The red kites came back. They nest in oaks.',
        },
      ],
    },
  ])
  expect(ids('sourdough')).toEqual([])
  expect(ids('')).toEqual([])
})

it('takes several words, parts of words, capitals and accents like the search for titles', () => {
  const one = save({ id: 'one', lines: ['The café in Zürich opens', 'at eight in the MORNING.'] })
  for (const words of ['cafe', 'CAFÉ zurich', 'morning caf', 'orn', 'zürich', 'at', 'g']) {
    expect([words, ids(words)]).toEqual([words, [one]])
  }
  for (const words of ['cafe berlin', 'xy', 'q', 'xy cafe']) {
    expect([words, ids(words)]).toEqual([words, []])
  }
  // In quotation marks they stand like this, also across two lines.
  expect(ids('"opens at eight"')).toEqual([one])
  expect(ids('“Opens at Eight”')).toEqual([one])
  expect(ids('"eight at"')).toEqual([])
  expect(ids('eight at')).toEqual([one])
})

it('finds words in other scripts, from right to left and without spaces', () => {
  const urdu = save({ id: 'urdu', lines: ['آج ہم سالن بنائیں گے', 'اور روٹی بھی'] })
  const arabic = save({ id: 'arabic', lines: ['مَرْحَبًا بِكُمْ فِي الدَّرْسِ'] })
  const hindi = save({ id: 'hindi', lines: ['आज हम रोटी बनाएंगे'] })
  const chinese = save({ id: 'chinese', lines: ['今天我们做面包', '很好吃'] })
  expect(ids('سالن')).toEqual([urdu])
  expect(ids('روٹی بنائیں')).toEqual([urdu])
  // With and without the signs for the vowels.
  expect(ids('مرحبا')).toEqual([arabic])
  expect(ids('الدَّرْسِ')).toEqual([arabic])
  expect(ids('रोटी')).toEqual([hindi])
  expect(ids('面包')).toEqual([chinese])
  expect(ids('面')).toEqual([chinese])
})

it('finds a sentence that goes on in the next paragraph, and once only', () => {
  const lines = Array.from({ length: 60 }, (_, i) => `this is line number ${i} of a long talk`)
  const id = save({ id: 'talk', lines, isAutomatic: true })
  expect(texts.get('talk')!.paragraphs.length).toBeGreaterThan(3)
  for (let i = 0; i < 59; i++) {
    const [match, ...others] = find(`"number ${i} of a long talk this is line number ${i + 1} of"`)
    expect(others).toEqual([])
    expect(match).toMatchObject({ id, isAutomatic: true, more: 0, places: [{ seconds: i * 3 }] })
    expect(match!.places).toHaveLength(1)
    expect(match!.places[0]!.text).toContain(`number ${i} of a long talk this is`)
  }
  // Several places of one video belong together, the first ones first.
  const [match] = find('talk')
  expect(match!.places.map(({ seconds }) => seconds)).toEqual(
    texts
      .get('talk')!
      .paragraphs.slice(0, 3)
      .map(({ seconds }) => seconds),
  )
  expect(match!.more).toBe(texts.get('talk')!.paragraphs.length - 3)
})

it('leads to the place in the file, whatever was cut', () => {
  const lines = Array.from({ length: 40 }, (_, i) => (i === 20 ? 'the secret spice' : `line ${i}`))
  const place = (id: string) =>
    find('spice').find((match) => match.id === byName.get(id))?.places[0]?.at
  const byName = new Map<string, number>()
  const add = (id: string, more: Partial<Saved>) => byName.set(id, save({ id, lines, ...more }))
  add('whole', {})
  add('part', { cuts: [[{ from: 50, to: 90 }]] })
  add('other part', { cuts: [[{ from: 0, to: 30 }]] })
  add('without sponsors', {
    cuts: [
      [
        { from: 0, to: 10 },
        { from: 25, to: null },
      ],
    ],
  })
  const files = [1, 2].map((i) => ({ title: `${i}`, file: `C:\\${i}.mp4` }))
  add('split', { files, cuts: [[{ from: 0, to: 45 }], [{ from: 45, to: 120 }]] })
  add('old split', { files, cuts: 'unknown' })
  expect(place('whole')).toEqual({ index: 0, seconds: 60 })
  expect(place('part')).toEqual({ index: 0, seconds: 10 })
  expect(place('without sponsors')).toEqual({ index: 0, seconds: 45 })
  expect(place('split')).toEqual({ index: 1, seconds: 15 })
  // Nobody wrote down how these files were cut.
  expect(place('old split')).toBeNull()
  // It is not said in this one.
  expect(ids('spice')).not.toContain(byName.get('other part'))
  expect(find('spice')).toHaveLength(5)
})

it('finds nothing of a removed video, and forgets its text', () => {
  const id = save({ id: 'gone', lines: ['a word to remember'] })
  save({ id: 'stays', lines: ['a word to remember'] })
  history.remove(id)
  expect(find('remember')).toHaveLength(1)
  texts.keepOnly((videoId) => videoId === 'stays')
  expect(texts.known()).toEqual(new Set(['stays']))
  expect(texts.size().videos).toBe(1)
  texts.keepOnly(() => false)
  expect(texts.size()).toEqual({ videos: 0, bytes: 0 })
})

it('keeps texts for the next start, and replaces the one of the same video', () => {
  const id = save({ id: 'one', lines: ['first words'] })
  const before = texts.get('one')
  texts.put('none')
  texts.close()
  expect(texts.get('one')).toEqual(before)
  expect(texts.get('none')).toBeUndefined()
  expect(texts.known()).toEqual(new Set(['one', 'none']))
  texts.put('one', { ...before!, paragraphs: paragraphsIn(srt(['other words']), false) })
  expect(ids('first')).toEqual([])
  expect(ids('other')).toEqual([id])
})

it('makes a damaged index again from the texts', async () => {
  for (let i = 0; i < 12; i++) save({ id: `video ${i}`, lines: [`word number ${i}`] })
  texts.close()
  const damage = (sql: string) => {
    const database = databaseFiles.open(file)
    database.unsafeMode()
    database.exec(sql)
    database.close()
  }
  for (const sql of [
    "UPDATE words_data SET block = x'00112233' WHERE id > 1",
    "UPDATE words_data SET block = x'00112233' WHERE id > 10",
    'DELETE FROM words_docsize WHERE id < 5',
    'DROP TABLE words',
  ]) {
    damage(sql)
    // It may be noticed only now, and then nothing is found this once.
    find('word number')
    await texts.whenRepaired()
    expect([sql, find('word number').length]).toEqual([sql, 12])
    save({ id: 'later', lines: ['a new word number'] })
    expect(find('new word')).toHaveLength(1)
    texts.keepOnly((videoId) => videoId !== 'later')
    texts.close()
  }
})

it('begins again with a file that is no database', () => {
  texts.close()
  writeFileSync(file, 'something else'.repeat(1000))
  save({ id: 'one', lines: ['still here'] })
  expect(find('still')).toHaveLength(1)
})

it('answers within half a second with 2,000 videos', () => {
  const words = Array.from({ length: 4000 }, (_, i) => `w${((i * 7919) % 100_003).toString(36)}x`)
  let next = 1
  const random = () => (next = (next * 48_271) % 2_147_483_647) / 2_147_483_647
  const word = () => words[Math.floor(random() ** 3 * words.length)]!
  for (let video = 0; video < 2000; video++) {
    const line = () => Array.from({ length: 8 }, word).join(' ')
    const lines = Array.from({ length: 60 }, line)
    if (video === 7) lines[30] = 'only here stands zanzibar'
    save({ id: `video ${video}`, lines, isAutomatic: true })
  }
  for (const wanted of [
    'zanzibar',
    words[0]!,
    `${words[1]!} ${words[2]!}`,
    'w',
    'wx',
    'nothing at all',
  ]) {
    const begun = performance.now()
    const found = find(wanted)
    expect(performance.now() - begun).toBeLessThan(500)
    if (wanted === 'zanzibar') expect(found).toHaveLength(1)
    if (wanted === words[0]) expect(found).toHaveLength(20)
  }
}, 120_000)
