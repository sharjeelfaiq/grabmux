import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { TextStore } from '@shared/backend/database/texts'
import { searchBelow, searchSaved } from '@shared/backend/text/search-texts'
import { MOST_OF_DESCRIPTION } from '@shared/facts/text/description'
import { databaseFiles, openDatabase, textsIn } from '../../../src/main/database/open-database'

let folder: string
let file: string
let history: HistoryStore
let settings: SettingsStore
let texts: TextStore
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-below-'))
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

function save(id: string, text: string, title = id): number {
  texts.putDescription(id, text)
  const at = new Date(Date.UTC(2026, 0, history.count + 1))
  const video = { id, title, durationSeconds: 60 }
  return history.add(video, { kind: 'best' }, `C:\\${id}.mp4`, undefined, at)
}
const find = (words: string) => searchBelow({ history, texts }, words)
const ids = (words: string) => find(words).map(({ id }) => id)
const inFile = (sql: string) => {
  const database = databaseFiles.open(file)
  database.unsafeMode()
  database.exec(sql)
  database.close()
}

it('finds the words below a video, with the sentence around them in one line', () => {
  const bread = save('bread', 'My bread.\n\nTwo cups of flour\nand a spoon of yeast.\n#baking')
  save('none', '')
  expect(find('flour')).toEqual([
    { id: bread, text: 'My bread. Two cups of flour and a spoon of yeast. #baking' },
  ])
  expect(ids('"flour and a"')).toEqual([bread])
  expect(ids('YEAST cups')).toEqual([bread])
  expect(ids('"cups yeast"')).toEqual([])
  expect(ids('#bak')).toEqual([bread])
  expect(ids('fl')).toEqual([bread])
  expect(ids('sugar')).toEqual([])
  expect(ids(' ')).toEqual([])
  // The lines stay for reading.
  expect(texts.description('bread')).toContain('flour\nand')
})

it('finds words in Urdu, Arabic and Hindi, with and without signs, and an emoji', () => {
  const urdu = save('urdu', 'آج کی ترکیب 🍞\nدو کپ آٹا اور خمیر')
  const arabic = save('arabic', 'مَرْحَبًا بِكُمْ\nكوبان من الدقيق')
  const hindi = save('hindi', 'आज की रोटी\nदो कप आटा')
  const chinese = save('chinese', '今天我们做面包')
  expect(ids('خمیر آٹا')).toEqual([urdu])
  expect(ids('🍞')).toEqual([urdu])
  expect(ids('مرحبا')).toEqual([arabic])
  expect(ids('आटा')).toEqual([hindi])
  expect(ids('面包')).toEqual([chinese])
})

it('finds the end of the longest text, and shows only a part of it', () => {
  const text = `${'kites and more kites\n'.repeat(600)}`.slice(0, MOST_OF_DESCRIPTION - 9)
  const id = save('long', `${text} zanzibar`)
  const [match] = find('zanzibar')
  expect(match).toMatchObject({ id, text: expect.stringContaining('zanzibar') as string })
  expect(match!.text.length).toBeLessThan(400)
})

it('does not find the same words twice, in the title and below it', () => {
  const tags = save('tags', '#kites #wind', '#kites #wind')
  const more = save('more', '#kites #wind #wales', '#kites #wind')
  expect(ids('kites')).toEqual([more])
  // Both are found by their title. Only one has something to read below it.
  const found = searchSaved({ history, texts, settings }, 'kites')
  expect(found.map(({ below }) => below)).toEqual(['#kites #wind #wales', null])
  // With a name of the user, the words of the site are something new to read.
  history.rename(tags, {
    quality: { kind: 'best', name: 'Wales' },
    file: 'C:\\Wales.mp4',
    files: undefined,
  })
  expect(ids('kites')).toEqual([more, tags])
})

it('puts those with the words below them behind the others', () => {
  save('below', 'About kites', 'Birds')
  save('title', '', 'Kites')
  const found = searchSaved({ history, texts, settings }, 'kites')
  expect(found.map(({ title, below }) => [title, below])).toEqual([
    ['Kites', null],
    ['Birds', 'About kites'],
  ])
})

it('forgets the words of a removed video, and takes new ones in place of the old', () => {
  const id = save('gone', 'About kites')
  const stays = save('stays', 'About kites')
  history.remove(id)
  expect(ids('kites')).toEqual([stays])
  texts.keepOnly((videoId) => videoId === 'stays')
  expect(texts.described()).toEqual(new Set(['stays']))
  expect(texts.size().videos).toBe(1)
  texts.putDescription('stays', 'About boats')
  expect(ids('kites')).toEqual([])
  expect(ids('boats')).toEqual([stays])
  texts.keepOnly(() => false)
  expect(texts.size()).toEqual({ videos: 0, bytes: 0 })
})

it('goes on with a file from before, and keeps what is said in it', () => {
  const track = { id: 'en', name: 'English', isAutomatic: false }
  const paragraphs = [{ seconds: 0, text: 'red kites', lines: [{ at: 0, seconds: 0 }] }]
  texts.put('older', { title: 'older', tracks: [track], track, paragraphs })
  texts.close()
  inFile('DROP TABLE descriptions; DROP TABLE parts_below; DROP TABLE words_below')
  expect(texts.get('older')?.paragraphs).toEqual(paragraphs)
  expect(texts.description('older')).toBeUndefined()
  const id = save('older', 'About kites')
  expect(ids('kites')).toEqual([id])
  expect(texts.size().videos).toBe(1)
})

it('makes a damaged index again', async () => {
  for (let i = 0; i < 12; i++) save(`video ${i}`, `Word number ${i}`)
  for (const sql of [
    "UPDATE words_below_data SET block = x'00112233' WHERE id > 1",
    'DELETE FROM words_below_docsize WHERE id < 5',
    'DROP TABLE words_below',
  ]) {
    texts.close()
    inFile(sql)
    // It may be noticed only now, and then nothing is found this once.
    find('word number')
    await texts.whenRepaired()
    expect([sql, ids('word number').length]).toEqual([sql, 12])
  }
})

it('answers within half a second with 2,000 videos', () => {
  const words = Array.from({ length: 4000 }, (_, i) => `w${((i * 7919) % 100_003).toString(36)}x`)
  let next = 1
  const random = () => (next = (next * 48_271) % 2_147_483_647) / 2_147_483_647
  const word = () => words[Math.floor(random() ** 3 * words.length)]!
  for (let video = 0; video < 2000; video++) {
    // Every tenth is as long as it can be.
    const long = Array.from({ length: video % 10 === 0 ? 1800 : 150 }, word).join(' ')
    save(`video ${video}`, video === 7 ? `${long} zanzibar` : long.slice(0, MOST_OF_DESCRIPTION))
  }
  for (const wanted of ['zanzibar', words[0]!, `${words[1]!} ${words[2]!}`, 'w', 'wx', 'nothing']) {
    const begun = performance.now()
    const found = find(wanted)
    expect(performance.now() - begun).toBeLessThan(500)
    if (wanted === 'zanzibar') expect(found).toHaveLength(1)
    if (wanted === words[0]) expect(found).toHaveLength(20)
  }
}, 120_000)
