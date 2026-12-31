import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { HandOver } from '@/backend/hand-over'
import { openDatabase } from '@/backend/open-database'
import { DOWNLOADS } from '@/platform/saving'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { readBackup, type Backup } from '@shared/backend/settings/backup-file'
import native, { drive } from '../../native/backup'
import engine, { phone, savedPath } from '../../native/engine'
import { closeAll } from '../../native/sqlite'

const best = { kind: 'best' } as const

/** A phone with so many saved videos, of which one can have several files. */
async function phoneWith(...counts: number[]) {
  const database = openDatabase(':memory:', '')
  const [settings, history] = [new SettingsStore(database, DOWNLOADS), new HistoryStore(database)]
  const source = join(mkdtempSync(join(tmpdir(), 'grabmux-source-')), 'source.mp4')
  writeFileSync(source, 'a video')
  const save = async (name: string) => {
    const { uri, name: real } = await engine.saveVideo(source, null, null, `${name}.mp4`)
    return `${uri}#${encodeURIComponent(real)}`
  }
  const add = async (title: string, count = 1) => {
    const files: { title: string; file: string }[] = []
    for (let i = 0; i < count; i++) {
      files.push({ title: `${i}`, file: await save(count > 1 ? `${title} ${i}` : title) })
    }
    const video = { id: `${title.toLowerCase()}_000001`, title, durationSeconds: 60 }
    history.add(video, best, files[0]!.file, count > 1 ? files : undefined)
    return files.map(({ file }) => file)
  }
  const files: string[][] = []
  for (const [index, count] of counts.entries()) files.push(await add(`Kites${index}`, count))
  return { settings, history, add, files, work: new HandOver({ settings, history }) }
}

const listAt = async (address: string) => (await readBackup(drive.lists.get(address)!)) as Backup

const isBackedUp = (history: HistoryStore) => history.list().map((video) => video.isBackedUp)

beforeEach(() => {
  Object.assign(drive, { isThere: true, opens: true, got: [], picked: null, stops: 0 })
  drive.lists.clear()
  phone.shared.length = 0
})
afterEach(() => jest.restoreAllMocks())
afterEach(closeAll)

it('hands the list and the files to Google Drive, and counts them only after a yes', async () => {
  const { work, history, settings, files } = await phoneWith(1, 1)
  const offer = await work.offer()
  expect(offer).toMatchObject({
    ...{ isDrive: true, fresh: { files: 2, bytes: 14 }, earlier: { files: 0 }, lastAt: null },
  })
  const reply = await work.start(false)
  expect(reply).toMatchObject({
    status: 'asked',
    asked: { isDrive: true, step: 1, steps: 1, files: 2, all: 2, isFromBefore: false },
  })
  const [{ uris, type }] = drive.got as [{ uris: string[]; type: string }]
  expect(type).toBe('*/*')
  const [list, ...others] = uris
  expect(others.sort()).toEqual(
    files
      .flat()
      .map((file) => file.split('#')[0])
      .sort(),
  )
  expect(decodeURIComponent(list!)).toMatch(/\/Grabmux backup \d{4}-\d\d-\d\d \d\d\.\d\d\.json$/)
  const { history: entries, system } = await listAt(list!)
  expect(system).toBe('Android')
  expect(entries.map(({ place, bytes }) => [place, bytes]).sort()).toEqual([
    ['Kites0.mp4', 7],
    ['Kites1.mp4', 7],
  ])

  expect(isBackedUp(history)).toEqual([false, false])
  expect(settings.lastBackupAt).toBeNull()
  expect(await work.yes()).toEqual({ status: 'done', isDrive: true, files: 2 })
  expect(isBackedUp(history)).toEqual([true, true])
  expect(settings.lastBackupAt).toBeGreaterThan(0)
  expect(settings.handedOver).toBeNull()
})

it('takes only new files the next time, or the earlier ones too', async () => {
  const { work, add } = await phoneWith(1)
  await work.start(false)
  await work.yes()
  expect((await work.offer()).fresh.files).toBe(0)
  expect(await work.start(false)).toMatchObject({ status: 'failed' })
  await add('Boats')
  expect(await work.offer()).toMatchObject({ fresh: { files: 1 }, earlier: { files: 1 } })
  expect(await work.start(false)).toMatchObject({ asked: { files: 1 } })
  // The list of each time has every video, so that the newest one is enough.
  expect((await listAt(drive.got.at(-1)!.uris[0]!)).history).toHaveLength(2)
  await work.no()
  expect(drive.got.at(-1)!.uris).toHaveLength(2)
  await work.stop()
  expect(await work.start(true)).toMatchObject({ asked: { files: 2 } })
})

it('asks after each group, and again when the same group is handed over once more', async () => {
  const { work, history } = await phoneWith(1, 250)
  expect(await work.start(false)).toMatchObject({
    asked: { step: 1, steps: 2, files: 199, done: 0, all: 251 },
  })
  expect(drive.got[0]!.uris).toHaveLength(200)
  expect(await work.no()).toMatchObject({ asked: { step: 1, files: 199 } })
  expect(drive.got[1]!.uris.slice(1)).toEqual(drive.got[0]!.uris.slice(1))
  expect(isBackedUp(history)).toEqual([false, false])
  expect(await work.yes()).toMatchObject({ asked: { step: 2, files: 52, done: 199, all: 251 } })
  // The video with 250 files is only half there.
  expect(isBackedUp(history).filter(Boolean).length).toBeLessThan(2)
  expect(drive.got[2]!.uris).toHaveLength(52)
  expect(await work.yes()).toEqual({ status: 'done', isDrive: true, files: 251 })
  expect(isBackedUp(history)).toEqual([true, true])
  const all = drive.got.slice(1).flatMap(({ uris }) => uris)
  expect(new Set(all).size).toBe(all.length)
}, 60_000)

it('stops after a group, and knows what comes next time', async () => {
  const single = await phoneWith(...Array.from({ length: 201 }, () => 1))
  await single.work.start(false)
  await single.work.yes()
  expect(await single.work.stop()).toEqual({ status: 'stopped', done: 199, all: 201, waiting: 2 })
  expect(single.work.asked()).toBeNull()
  expect(await single.work.offer()).toMatchObject({ fresh: { files: 2 }, lastAt: null })
}, 60_000)

it('keeps the question when Android ends Grabmux, before the other app opens', async () => {
  const { work, settings, history } = await phoneWith(1)
  let kept: unknown
  jest.spyOn(native, 'toDrive').mockImplementation(async () => {
    kept = settings.handedOver
    return true
  })
  await work.start(false)
  expect(kept).toMatchObject({
    isDrive: true,
    files: 1,
    whole: [`1 ${history.list()[0]!.finishedAt}`],
  })
  const later = new HandOver({ settings, history })
  expect(later.asked()).toMatchObject({ files: 1, isFromBefore: true })
  expect(await later.yes()).toMatchObject({ status: 'done' })
  expect(isBackedUp(history)).toEqual([true])
})

it('does not count a new video that has the number of a removed one', async () => {
  const { work, history, add } = await phoneWith(1)
  await work.start(false)
  const { id } = history.list()[0]!
  history.remove(id)
  // Nobody saves two videos within a millisecond, but a test can.
  await new Promise((done) => setTimeout(done, 5))
  await add('Boats')
  expect(history.list()[0]).toMatchObject({ id, title: 'Boats' })
  await work.yes()
  expect(isBackedUp(history)).toEqual([false])
  expect((await work.offer()).fresh.files).toBe(1)
})

it('opens the Share menu without Google Drive, and where it does not open', async () => {
  const { work } = await phoneWith(1)
  drive.isThere = false
  expect(await work.start(false)).toMatchObject({ asked: { isDrive: false } })
  drive.isThere = true
  drive.opens = false
  expect(await work.no()).toMatchObject({ asked: { isDrive: false } })
  expect(phone.shared).toHaveLength(2)
  expect(phone.shared[0]).toContain('app.grabmux.backup')
  expect(drive.got).toEqual([])
})

it('says why nothing was handed over, and asks nothing then', async () => {
  const empty = await phoneWith()
  expect(await empty.work.start(false)).toEqual({
    status: 'failed',
    message: 'There are no saved files to back up yet.',
  })
  const { work, files } = await phoneWith(1)
  jest.spyOn(native, 'writeList').mockRejectedValueOnce(new Error('ENOSPC'))
  expect(await work.start(false)).toMatchObject({
    message: 'The list could not be written. Free some space on this phone, then back up again.',
  })
  expect(work.asked()).toBeNull()

  // Deleted while the question was open.
  await work.start(false)
  rmSync(savedPath(files[0]![0]!)!)
  expect(await work.no()).toMatchObject({ status: 'stopped', done: 0 })
  expect(work.asked()).toBeNull()
})
