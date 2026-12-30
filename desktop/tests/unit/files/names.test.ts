import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { listUnfinished } from '@shared/backend/downloads/unfinished-files'
import type { RenameAnswer } from '@shared/backend/options'
import { changedChoice } from '@shared/backend/queue/change-queued'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { renameSaved, withOtherTitle } from '@shared/backend/saved/rename-saved'
import { SavedVideos } from '@shared/backend/saved/saved-videos'
import { nameIn } from '@shared/backend/files/list-folder'
import { USUAL_NAMING } from '@shared/facts/files/naming'
import type { QualityChoice } from '@shared/facts/video/quality'
import { MAX_VIDEO_NAME, videoNameSchema } from '@shared/facts/files/video-name'
import { openDatabase } from '../../../src/main/database/open-database'
import { filesBeside, renameFile } from '../../../src/main/saved/saved-file'

let folder: string
let history: HistoryStore
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-names-'))
  history = new HistoryStore(openDatabase(':memory:'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }))

const ID = 'kites_00001'
const FAMILY = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'
const URDU = '\u067e\u062a\u0646\u06af \u0628\u0627\u0632\u06cc'
const make = (...names: string[]) =>
  names.map((name) => {
    writeFileSync(join(folder, name), name)
    return join(folder, name)
  })
const inFolder = () => readdirSync(folder).sort()

describe('a name that somebody typed', () => {
  const video = { id: ID, channel: 'Kite Club', publishedOn: '2026-12-01' }
  const nameOf = (title: string, naming = {}) =>
    nameIn(folder, { video: { ...video, title }, naming: { ...USUAL_NAMING, ...naming } })

  it.each([
    ['a/b: "c" <d> |e|? *', `a b c d e [${ID}]`],
    ['CON', `_CON [${ID}]`],
    ['lpt1.mp4', `_lpt1.mp4 [${ID}]`],
    ['Ends with dots...', `Ends with dots [${ID}]`],
    [URDU, `${URDU} [${ID}]`],
    [`Trip ${FAMILY}`, `Trip ${FAMILY} [${ID}]`],
    ['???', ID],
  ])('makes a file out of %j', (title, expected) => {
    const name = nameOf(title)
    expect(name).toBe(expected)
    make(`${name}.mp4`)
    expect(inFolder()).toEqual([`${name}.mp4`])
  })

  it('keeps what Settings say about names, and shortens a very long one', () => {
    expect(nameOf('Our trip', { fileName: 'channel', idInName: false })).toBe(
      'Kite Club - Our trip',
    )
    const long = nameOf(FAMILY.repeat(MAX_VIDEO_NAME / FAMILY.length))
    expect(long).toMatch(new RegExp(`^(${FAMILY})+ \\[${ID}\\]$`, 'u'))
    make(`${long}.mp4`)
  })

  it('has to have a sign, and not too many', () => {
    expect(videoNameSchema.parse('  Our trip ')).toBe('Our trip')
    for (const name of ['', '  ', 'k'.repeat(MAX_VIDEO_NAME + 1)]) {
      expect(videoNameSchema.safeParse(name).success).toBe(false)
    }
  })
})

it.each([
  ['Red kites [kites_00001]', 'Our trip [kites_00001]'],
  ['07 - Red kites [kites_00001] (2)', '07 - Our trip [kites_00001] (2)'],
  ['Red kites club - Red kites', 'Red kites club - Our trip'],
  [
    '2026-12-01 Red kites (0.10-0.20) [kites_00001]',
    '2026-12-01 Our trip (0.10-0.20) [kites_00001]',
  ],
  // Somebody has changed it already, so nothing of the old title is there.
  ['Holiday [kites_00001]', 'Our trip [kites_00001]'],
  ['Holiday', 'Our trip'],
])('puts another title into %j', (file, expected) => {
  const titles = { before: 'Red kites', after: 'Our trip', id: ID }
  expect(withOtherTitle(file, titles, folder)).toBe(expected)
})

it('knows a title again that was shortened, and shortens the next one', () => {
  const before = 'Red kites over the hills '.repeat(12)
  const file = `${before.slice(0, 120)} [${ID}]`
  const titles = { before, after: 'k'.repeat(300), id: ID }
  const name = withOtherTitle(file, titles, folder)
  expect(name).toMatch(/^k+ \[kites_00001\]$/)
  make(`${name} (99).en-auto.srt`)
  expect(withOtherTitle(name, { before: titles.after, after: '???', id: ID }, folder)).toBe(
    `[${ID}]`,
  )
})

describe('a video that waits or was interrupted', () => {
  const kites = { id: ID, title: 'Red kites' }
  const named = { kind: 'best', name: 'Our trip' } as const

  it('keeps its name in the queue, also when all videos get another quality', () => {
    const queue = new QueueStore(openDatabase(':memory:'))
    queue.add(kites, named)
    const [item] = queue.list()
    expect(item).toMatchObject({ title: 'Our trip', siteTitle: 'Red kites' })
    const input = { id: null, quality: { kind: 'audio' as const }, replacesAll: true as const }
    expect(changedChoice(input, item!, input.quality).quality).toEqual({
      ...{ kind: 'audio', name: 'Our trip' },
    })
  })

  it('goes on from its files under another name, and is listed once', async () => {
    const database = openDatabase(':memory:')
    const unfinished = new UnfinishedStore(database)
    const queue = new QueueStore(database)
    unfinished.save({ videoId: ID, title: 'Red kites', quality: { kind: 'best' }, folder })
    make('part')
    expect(unfinished.find(ID, named)).toMatchObject({ folder })
    expect(unfinished.find(ID, { kind: 'audio', name: 'Our trip' })).toBeUndefined()
    const listed = () => listUnfinished(unfinished, { items: queue.list() } as never, undefined)
    expect(await listed()).toMatchObject([{ title: 'Red kites' }])
    queue.add(kites, named)
    expect(await listed()).toEqual([])

    unfinished.save({ videoId: ID, title: 'Red kites', quality: named, folder })
    expect(unfinished.list()).toHaveLength(1)
    expect(unfinished.find(ID, { kind: 'best' })).toMatchObject({
      title: 'Red kites',
      quality: named,
    })
  })
})

describe('a saved video', () => {
  const options = () => ({ history, filesBeside, renameFile })
  const add = (files: string[], quality: QualityChoice = { kind: 'best' }) => {
    const video = { id: ID, title: 'Red kites', durationSeconds: 60 }
    const listed = files.length > 1 ? files.map((file) => ({ title: 'Part', file })) : undefined
    history.add(video, quality, files[0]!, listed)
    return history.list()[0]!.id
  }
  const rename = (id: number, name: string, change = {}) =>
    renameSaved({ ...options(), ...change }, { id, name })
  type Options = ConstructorParameters<typeof SavedVideos>
  const texts = { tidy: () => undefined }
  const shown = () =>
    new SavedVideos(
      { history } as unknown as Options[0],
      {} as Options[1],
      texts,
      new AbortController().signal,
    ).list()

  it('gets another name together with the files beside it, and its old one back', async () => {
    const [file] = make(
      `Red kites [${ID}].mp4`,
      `Red kites [${ID}].en.srt`,
      `Red kites [${ID}].de-auto.vtt`,
      `Red kites [${ID}].notes.docx`,
      `Red kites [${ID}] (2).mp4`,
    )
    const id = add([file!])
    expect(await rename(id, ' Our trip: day 1 ')).toBeNull()
    const others = [`Red kites [${ID}] (2).mp4`, `Red kites [${ID}].notes.docx`]
    const renamed = ['de-auto.vtt', 'en.srt', 'mp4'].map((end) => `Our trip day 1 [${ID}].${end}`)
    expect(inFolder()).toEqual([...renamed, ...others])
    expect(await shown()).toMatchObject([
      {
        ...{ id, videoId: ID, title: 'Our trip: day 1', siteTitle: 'Red kites', bytes: 27 },
        file: join(folder, `Our trip day 1 [${ID}].mp4`),
      },
    ])
    // Without a name it is called as on the site again.
    expect(await rename(id, '  ')).toBeNull()
    expect(inFolder()).toContain(`Red kites [${ID}].en.srt`)
    const [item] = await shown()
    expect(item).toMatchObject({ title: 'Red kites', quality: { kind: 'best' }, file })
    expect(item).not.toHaveProperty('siteTitle')
  })

  it('gets a number when the name is taken, and its subtitles too', async () => {
    const [file] = make('Red kites.mp4', 'Red kites.en.srt', 'Our trip.mp4')
    const id = add([file!])
    expect(await rename(id, 'Our trip')).toBeNull()
    expect(inFolder()).toEqual(['Our trip (2).en.srt', 'Our trip (2).mp4', 'Our trip.mp4'])
    // Only another case is the same name for Windows.
    expect(await rename(add(make('Red kites.mp4')), 'RED KITES')).toBeNull()
    expect(inFolder()).toContain('RED KITES.mp4')
  })

  it('gives the picture and the description beside it the same number', async () => {
    const files = make('Red kites.mp4', 'Red kites.jpg', 'Red kites.txt')
    make('Our trip.mp4')
    expect(await rename(add(files), 'Our trip')).toBeNull()
    const renamed = ['jpg', 'mp4', 'txt'].map((ending) => `Our trip (2).${ending}`)
    expect(inFolder()).toEqual([...renamed, 'Our trip.mp4'])
    expect(history.list()[0]!.files?.map(({ file }) => file)).toEqual(
      ['mp4', 'jpg', 'txt'].map((ending) => join(folder, `Our trip (2).${ending}`)),
    )
  })

  it('keeps every name when one file is open, or the new name cannot be kept', async () => {
    const files = make('1 Red kites.jpg', '2 Red kites.jpg', '3 Red kites.jpg')
    const id = add(files)
    const before = history.list()
    const locked = (file: string, savedAt: number, name: string): Promise<RenameAnswer> =>
      file === files[1] ? Promise.resolve('refused') : renameFile(file, savedAt, name)
    expect(await rename(id, 'Our trip', { renameFile: locked })).toMatch(
      /^Windows did not allow the new name.*Close other programs/,
    )
    expect(inFolder()).toEqual(['1 Red kites.jpg', '2 Red kites.jpg', '3 Red kites.jpg'])
    const full = Object.create(history, {
      rename: {
        value: () => {
          throw new Error('disk full')
        },
      },
    }) as HistoryStore
    expect(await rename(id, 'Our trip', { history: full })).toMatch(/^Grabmux could not write down/)
    expect(inFolder()).toEqual(['1 Red kites.jpg', '2 Red kites.jpg', '3 Red kites.jpg'])
    expect(history.list()).toEqual(before)

    // One of several may be gone.
    rmSync(files[2]!)
    expect(await rename(id, 'Our trip')).toBeNull()
    expect(inFolder()).toEqual(['1 Our trip.jpg', '2 Our trip.jpg'])
    expect(history.list()[0]!.files?.map(({ file }) => file)).toEqual([
      join(folder, '1 Our trip.jpg'),
      join(folder, '2 Our trip.jpg'),
      files[2],
    ])
  })

  it('changes only the entry of a video that was split', async () => {
    const files = make('01 - Intro.mp4', '02 - End.mp4')
    const id = add(files, { kind: 'best', split: {} })
    expect(await rename(id, 'Our trip')).toBeNull()
    expect(inFolder()).toEqual(['01 - Intro.mp4', '02 - End.mp4'])
    expect(await shown()).toMatchObject([{ title: 'Our trip', siteTitle: 'Red kites' }])
  })

  it('says why a file keeps its name', async () => {
    const [file] = make('Red kites.mp4')
    const id = add([file!])
    expect(await rename(99, 'Our trip')).toBe('The file was moved, renamed or deleted.')
    rmSync(file!)
    expect(await rename(id, 'Our trip')).toBe('The file was moved, renamed or deleted.')
    mkdirSync(file!)
    expect(await rename(id, 'Our trip')).toMatch(/^Another file has this name now/)
    expect(existsSync(file!)).toBe(true)
    expect(await shown()).toMatchObject([{ title: 'Red kites' }])
  })
})
