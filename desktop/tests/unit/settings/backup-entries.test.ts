import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import { FAVOURITES } from '@shared/api'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { addEntries, entriesOf, joinLists } from '@shared/backend/settings/backup-entries'
import { readBackup, writeBackup, type Backup } from '@shared/backend/settings/backup-file'
import { pairUp } from '@shared/backend/settings/pair-files'
import { openDatabase } from '../../../src/main/database/open-database'

const root = mkdtempSync(join(tmpdir(), 'grabmux-entries-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const best = { kind: 'best' } as const

let clock = Date.UTC(2026, 11, 1)
function device(name: string) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
  const settings = new SettingsStore(database, saveFolder)
  const history = new HistoryStore(database)
  const put = (place: string, bytes: number) => {
    const file = join(saveFolder, place)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, 'x'.repeat(bytes))
    return file
  }
  /** Each list goes through its file, as in a real backup. */
  const list = async () => {
    const text = await writeBackup({
      ...{ madeAt: clock++, system: 'Windows', settings: settings.get() },
      ...{
        ...(await entriesOf({ settings, history })),
        endedHints: [],
        texts: [],
        descriptions: [],
      },
    })
    return (await readBackup(text)) as Backup
  }
  const add = (title: string, places: [string, number][]) => {
    const files = places.map(([place, bytes]) => ({ title: place, file: put(place, bytes) }))
    const video = { id: `${title.toLowerCase()}_00001`, title, durationSeconds: 60 }
    const pieces = files.length > 1 ? files : undefined
    return history.add(video, best, files[0]!.file, pieces, new Date(clock++))
  }
  const titles = (id: number) =>
    history.list().flatMap((one) => (one.collections.includes(id) ? one.title : []))
  return { saveFolder, settings, history, put, list, add, titles }
}
type Entry = Backup['history'][number]
const byTitle = (list: Pick<Backup, 'history'>, title: string): Entry =>
  list.history.find((one) => one.title === title)!

it('writes down the size of each file, and none for a file that is gone', async () => {
  const pc = device('sizes')
  pc.add('Kites', [['Sky/Kites.mp4', 5]])
  pc.add('Boats', [
    ['Boats/One.mp4', 3],
    ['Boats/Two.mp4', 4],
  ])
  pc.add('Gone', [['Gone.mp4', 9]])
  rmSync(join(pc.saveFolder, 'Gone.mp4'))
  pc.add('Empty', [['Empty.mp4', 0]])
  const list = await pc.list()
  expect(byTitle(list, 'Kites')).toMatchObject({ place: 'Sky/Kites.mp4', bytes: 5 })
  expect(byTitle(list, 'Boats').files).toEqual([
    { title: 'Boats/One.mp4', place: 'Boats/One.mp4', bytes: 3 },
    { title: 'Boats/Two.mp4', place: 'Boats/Two.mp4', bytes: 4 },
  ])
  expect(byTitle(list, 'Gone').bytes).toBeUndefined()
  expect(byTitle(list, 'Empty').bytes).toBeUndefined()
})

it('leaves out a size that makes no sense, and keeps the entry', async () => {
  const pc = device('senseless')
  pc.add('Kites', [['Kites.mp4', 5]])
  const good = await pc.list()
  for (const bytes of [0, -5, 1.5, '5', null, 1e300]) {
    const entry = { ...good.history[0]!, bytes } as Entry
    const text = await writeBackup({
      ...{ ...good, settings: pc.settings.get(), history: [entry] },
    })
    const { history } = (await readBackup(text)) as Backup
    expect(history).toMatchObject([{ title: 'Kites' }])
    expect(history[0]!.bytes).toBeUndefined()
  }
})

it('does not open a file of another size as this video', async () => {
  const pc = device('one')
  pc.add('Kites', [['Kites.mp4', 5]])
  pc.add('Boats', [['Sea/Boats.mp4', 6]])
  pc.add('Gone', [['Gone.mp4', 7]])
  const other = device('other')
  other.put('Kites.mp4', 50)
  other.put('Sea/Boats.mp4', 60)
  const flat = other.put('Boats.mp4', 6)
  const reply = await addEntries(other, await pc.list())
  expect(reply).toMatchObject({ added: 3, missing: 2 })
  const files = other.history.list().map(({ title, file }) => [title, file])
  expect(Object.fromEntries(files)).toEqual({
    Kites: '',
    Boats: flat,
    Gone: join(other.saveFolder, 'Gone.mp4'),
  })
})

it('sorts entries into collections that are here under another time', async () => {
  const pc = device('sorted')
  const ids = [pc.add('Kites', [['Kites.mp4', 5]]), pc.add('Boats', [['Boats.mp4', 6]])]
  pc.history.collections.change({ do: 'add', name: 'Study', videos: ids })
  pc.history.collections.put(FAVOURITES.id, ids)
  const list = await pc.list()
  // The clock of the other device was ahead.
  byTitle(list, 'Boats').finishedAt = Date.now() + 1e9

  const other = device('sorted-too')
  const again = other.add('Kites', [['Kites.mp4', 5]])
  const here = new Map([[byTitle(list, 'Kites'), again]])
  const { added, numbers } = await addEntries(other, list, here)
  expect(added).toBe(1)
  const items = other.history.list()
  expect(items).toHaveLength(2)
  expect(numbers).toEqual(
    list.history.map(({ title }) => items.find((one) => one.title === title)!.id),
  )
  expect(other.titles(FAVOURITES.id).sort()).toEqual(['Boats', 'Kites'])
  expect(other.titles(other.history.collections.list()[0]!.id).sort()).toEqual(['Boats', 'Kites'])
})

it('joins the lists of a phone and a PC', async () => {
  const [pc, phone] = [device('pc'), device('phone')]
  const kites = pc.add('Kites', [['Sky/Kites.mp4', 5]])
  pc.history.collections.change({ do: 'add', name: 'Study', videos: [kites] })
  pc.history.remove(pc.add('Removed', [['Removed.mp4', 1]]))
  const fromPc = await pc.list()
  await addEntries(phone, fromPc)
  const [there] = phone.history.list()
  phone.history.collections.put(FAVOURITES.id, [there!.id])
  phone.history.collections.change({ do: 'add', name: 'Recipes', videos: [there!.id] })
  phone.add('Boats', [['Boats.mp4', 6]])
  const fromPhone = await phone.list()

  const joined = joinLists([fromPc, fromPhone])
  expect(joinLists([fromPhone, fromPc])).toEqual(joined)
  expect(joined.collections.sort()).toEqual(['Recipes', 'Study'])
  expect(joined.remembered).toMatchObject([{ videoId: 'removed_00001' }])
  expect(joined.entries.map(({ video }) => video.title).sort()).toEqual(['Boats', 'Kites'])
  const { video, places } = joined.entries.find((one) => one.video.title === 'Kites')!
  expect(video).toMatchObject({ isFavourite: true })
  expect(video.collections?.sort()).toEqual(['Recipes', 'Study'])
  // The phone does not have the file, so only the PC knows its size.
  expect(places).toEqual([[{ place: 'Sky/Kites.mp4', bytes: 5 }]])
  expect(joinLists([])).toEqual({ entries: [], remembered: [], collections: [] })
})

it('finds the file of a renamed video through the older list', async () => {
  const pc = device('renamed')
  const id = pc.add('Kites', [['Kites.mp4', 5]])
  const before = await pc.list()
  const file = pc.put('Dragons.mp4', 5)
  pc.history.rename(id, { quality: { ...best, name: 'Dragons' }, file, files: undefined })
  const { entries } = joinLists([before, await pc.list()])
  expect(entries).toHaveLength(1)
  expect(entries[0]!.video.quality.name).toBe('Dragons')
  expect(entries[0]!.places).toEqual([
    [
      { place: 'Dragons.mp4', bytes: 5 },
      { place: 'Kites.mp4', bytes: 5 },
    ],
  ])
  expect(pairUp(entries[0]!.places, [{ place: 'Kites.mp4', bytes: 5 }])).toMatchObject([
    { found: [0] },
  ])
})

it('knows a file under its earlier name also from a list without sizes', async () => {
  const pc = device('no-sizes')
  pc.add('Dragons', [['Dragons.mp4', 5]])
  const list = await pc.list()
  const entry = { ...list.history[0]!, place: 'Kites.mp4', bytes: undefined }
  const [joined] = joinLists([list, { ...list, madeAt: 1, history: [entry] }]).entries
  expect(joined!.places).toEqual([
    [
      { place: 'Dragons.mp4', bytes: 5 },
      { place: 'Kites.mp4', bytes: 5 },
    ],
  ])
})

it('has a place for each file, but none for a text, a program or another folder', async () => {
  const pc = device('kinds')
  pc.add('Kites', [
    ['Kites.mp4', 5],
    ['Kites.txt', 6],
  ])
  const list = await pc.list()
  expect(joinLists([list]).entries[0]!.places).toEqual([[{ place: 'Kites.mp4', bytes: 5 }], []])
  const places = ['../x.mp4', 'C:\\x.mp4', '//server/x.mp4', 'x.exe', 'a/../x.mp4', '']
  const [entry] = list.history
  const forged = places.map((place, finishedAt) => ({
    ...entry!,
    ...{ finishedAt, place, files: undefined },
  }))
  const { entries } = joinLists([{ ...list, history: forged }])
  expect(entries.map((one) => one.places)).toEqual(places.map(() => [[]]))
})

it('does not mix files when an older list has another number of them', async () => {
  const pc = device('pieces')
  pc.add('Boats', [
    ['One.mp4', 3],
    ['Two.mp4', 4],
  ])
  const list = await pc.list()
  const whole = { ...list.history[0]!, place: 'Whole.mp4', bytes: 7, files: undefined }
  const older = { ...list, madeAt: 1, history: [whole] }
  expect(joinLists([older, list]).entries[0]!.places).toEqual([
    [{ place: 'One.mp4', bytes: 3 }],
    [{ place: 'Two.mp4', bytes: 4 }],
  ])
})
