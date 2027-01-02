import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { FAVOURITES, requests } from '@shared/api'
import * as saving from '@platform/saving'
import { FAT_LIMIT } from '@shared/backend/files/folders'
import { prepareDrive } from '../../../src/main/platform/drive'
import {
  backedUp,
  contentOf,
  device,
  filesOf,
  LIST,
  listIn,
  newFolder,
  put,
  type Device,
} from './backup-devices'

vi.mock('@shared/backend/settings/is-media', () => ({ isMedia: () => Promise.resolve(true) }))
vi.mock('@platform/saving', async (load) => ({ ...(await load<typeof saving>()) }))

// The note of a copy whose drive is gone stays there.
prepareDrive(newFolder(), false)

const kites = (pc: Device) => {
  pc.save('Sky/Kites.mp4')
  pc.save({ 'Boats/One.mp4': '1', 'Boats/Two.mp4': '22', 'Boats/Boats.txt': 'words' })
  pc.save('Sound.mp3')
}
const full = Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' })

it('copies the list and every file, and only what is new the next time', async () => {
  const { pc, folder } = await backedUp(kites)
  expect(pc.work.state()).toMatchObject({
    ...{ what: 'backup', all: 4, done: 4, copied: 4, there: 0, gone: 0, problem: null },
    ...{ folder, title: null, bytes: 25, total: 25 },
  })
  expect(requests['backup:state'].output.parse(pc.work.state())).toEqual(pc.work.state())
  expect(pc.awake).toEqual([true, false])
  expect(filesOf(folder)).toEqual({
    'Boats/One.mp4': '1',
    'Boats/Two.mp4': '22',
    'Sky/Kites.mp4': 'Sky/Kites.mp4',
    'Sound.mp3': 'Sound.mp3',
  })
  const list = await listIn(folder)
  expect(list).toMatchObject({ system: 'Windows', texts: [] })
  expect(list.history.map(({ place, bytes }) => [place, bytes])).toEqual([
    ['Sound.mp3', 9],
    ['Boats/One.mp4', 1],
    ['Sky/Kites.mp4', 13],
  ])
  expect(pc.work.state().lastAt).toBeGreaterThan(Date.now() - 10_000)

  const before = filesOf(folder)
  expect(await pc.backUp()).toMatchObject({ step: 'done', copied: 0, all: 0, there: 4 })
  pc.save('New.webm')
  expect(await pc.backUp()).toMatchObject({ step: 'done', copied: 1, there: 4 })
  expect(filesOf(folder)).toEqual({ ...before, 'New.webm': 'New.webm' })
})

it('writes no path, no sign-in and no name of the user into the backup', async () => {
  const { pc, folder } = await backedUp((pc) => {
    pc.save('Kites.mp4')
    pc.settings.set({ proxy: 'own' })
    pc.settings.botChecks = { youtube: { at: 1 } }
  })
  const text = readFileSync(join(folder, LIST), 'utf8')
  expect(text).not.toContain(JSON.stringify(pc.saveFolder).slice(1, -1))
  expect(text).not.toContain('botChecks')
  expect(text).not.toContain('proxy')
  expect(text).not.toContain('backupFolder')
  expect(Object.keys(contentOf(folder))).toEqual([LIST, 'Kites.mp4'])
})

it('does not copy a renamed video again, and a changed one beside the old one', async () => {
  const { pc, folder } = await backedUp((pc) => {
    pc.save('Kites.mp4')
    pc.save('Boats.mp4')
  })
  const [item] = pc.byTitle('Kites')
  const file = join(pc.saveFolder, 'Dragons.mp4')
  renameSync(item!.file, file)
  pc.history.rename(item!.id, {
    quality: { kind: 'best', name: 'Dragons' },
    file,
    files: undefined,
  })
  put(pc.saveFolder, 'Boats.mp4', 'a longer one')
  expect(await pc.backUp()).toMatchObject({ copied: 1, there: 1 })
  expect(filesOf(folder)).toEqual({
    'Boats (2).mp4': 'a longer one',
    'Boats.mp4': 'Boats.mp4',
    'Kites.mp4': 'Kites.mp4',
  })
  const { history } = await listIn(folder)
  expect(history.map(({ place, quality }) => [place, quality.name])).toEqual([
    ['Boats (2).mp4', undefined],
    ['Kites.mp4', 'Dragons'],
  ])
  expect(await pc.backUp()).toMatchObject({ copied: 0, there: 2 })
})

it('keeps the size of a file that changed while the others were copied', async () => {
  const pc = device('changing')
  pc.save('Kites.mp4')
  await pc.choose(newFolder())
  const { add } = pc.target
  pc.target.add = (from, ...rest) => {
    writeFileSync(from, 'a much longer one')
    return add(from, ...rest)
  }
  await pc.backUp()
  const folder = pc.settings.backupFolder!
  expect((await listIn(folder)).history).toMatchObject([{ bytes: 17 }])
  const fresh = device('changed')
  expect(await fresh.restore(folder)).toMatchObject({ copied: 1 })
})

it('keeps apart two files with one name and one size', async () => {
  const pc = device('twins')
  pc.save('Kites.mp4', { id: 'kites_00001' })
  // It was saved into another folder, so in the backup it has no folder.
  const file = put(newFolder('earlier'), 'Kites.mp4', 'KITES.MP4')
  pc.history.add({ id: 'other_00001', title: 'Other', durationSeconds: 5 }, { kind: 'best' }, file)
  await pc.choose(newFolder())
  const folder = join(pc.settings.backupFolder!)
  for (const copied of [2, 0, 0]) expect(await pc.backUp()).toMatchObject({ copied })
  const fresh = device('apart')
  expect(await fresh.restore(folder)).toMatchObject({ copied: 2 })
  expect(readFileSync(fresh.byTitle('Kites')[0]!.file, 'utf8')).toBe('Kites.mp4')
  expect(readFileSync(fresh.byTitle('Other')[0]!.file, 'utf8')).toBe('KITES.MP4')
})

it('does not call the backup of another folder the last one', async () => {
  const { pc, folder } = await backedUp((pc) => pc.save('Kites.mp4'))
  expect((await pc.choose(folder)).lastAt).not.toBeNull()
  expect((await pc.choose(pc.saveFolder)).lastAt).not.toBeNull()
  expect((await pc.choose(newFolder())).lastAt).toBeNull()
})

it('stops while the folder is still read', async () => {
  const { pc, folder } = await backedUp((pc) => pc.save('Sky/Kites.mp4'))
  const before = readFileSync(join(folder, LIST), 'utf8')
  pc.save('Boats.mp4')
  expect(pc.work.isRunning).toBe(false)
  pc.work.start()
  expect(pc.work.isRunning).toBe(true)
  expect(await pc.work.stop()).toMatchObject({ step: 'stopped', all: 0, copied: 0 })
  expect(pc.work.isRunning).toBe(false)
  expect(readFileSync(join(folder, LIST), 'utf8')).toBe(before)
})

it('goes on after a stop, and leaves nothing unfinished', async () => {
  const pc = device('stopped')
  for (let video = 0; video < 5; video++) pc.save(`Kites ${video}.mp4`)
  const folder = join(newFolder(), 'Grabmux backup')
  await pc.choose(folder)
  const { add } = pc.target
  let copies = 0
  pc.target.add = async (from, folder, place, signal, moved) => {
    if (++copies === 3) void pc.work.stop()
    return add(from, folder, place, signal, moved)
  }
  const state = await pc.backUp()
  expect(state).toMatchObject({ step: 'stopped', copied: 2, all: 5, problem: null, lastAt: null })
  expect(Object.keys(contentOf(folder))).toEqual([LIST, 'Kites 3.mp4', 'Kites 4.mp4'])
  expect((await listIn(folder)).history).toHaveLength(5)
  expect(await pc.backUp()).toMatchObject({ step: 'done', copied: 3, there: 2 })
  expect(Object.keys(filesOf(folder))).toHaveLength(5)
})

it('has a list after a crash, also for the files that came before it', async () => {
  const pc = device('crashed')
  pc.save('Kites.mp4')
  pc.save('Boats.mp4')
  const folder = join(newFolder(), 'Grabmux backup')
  await pc.choose(folder)
  const { add } = pc.target
  let atCopy: string | undefined
  pc.target.add = (from, ...rest) => {
    atCopy ??= readFileSync(join(folder, LIST), 'utf8')
    return add(from, ...rest)
  }
  await pc.backUp()
  writeFileSync(join(folder, LIST), atCopy!)
  rmSync(join(folder, 'Kites.mp4'))
  const fresh = device('fresh')
  expect(await fresh.restore(folder)).toMatchObject({ step: 'done', copied: 1, missing: 1 })
  expect(filesOf(fresh.saveFolder)).toEqual({ 'Boats.mp4': 'Boats.mp4' })
})

it('says before the first file when there is too little room', async () => {
  const pc = device('no-room')
  pc.save('Kites.mp4')
  const folder = join(newFolder(), 'Grabmux backup')
  await pc.choose(folder)
  const free = vi.spyOn(saving, 'freeBytesFor').mockResolvedValue(8)
  const state = await pc.backUp()
  free.mockRestore()
  expect(state).toMatchObject({ step: 'failed', copied: 0, lastAt: null })
  expect(state.problem).toMatch(/^Not enough space for the backup: .*Nothing was copied/)
  expect(contentOf(folder)).toEqual({})
})

it('ends when the drive is full or the folder is gone, and keeps what is copied', async () => {
  for (const reason of ['full', 'gone'] as const) {
    const pc = device(reason)
    pc.save('Kites.mp4')
    pc.save('Boats.mp4')
    const folder = join(newFolder(), 'Grabmux backup')
    await pc.choose(folder)
    const { add } = pc.target
    pc.target.add = async (...input) => {
      if (input[2] === 'Boats.mp4') return add(...input)
      if (reason === 'full') throw full
      renameSync(folder, `${folder} elsewhere`)
      return add(...input)
    }
    const state = await pc.backUp()
    expect(state).toMatchObject({ step: 'failed', copied: 1, all: 2, lastAt: null })
    expect(state.problem).toMatch(
      reason === 'full'
        ? /^The drive of the backup folder is full\. 1 of 2 files are copied\./
        : /^The backup folder cannot be used any more\. 1 of 2 files are copied\./,
    )
    // It is not made anew, because half a backup elsewhere helps nobody.
    expect(existsSync(folder)).toBe(reason === 'full')
    pc.target.add = add
    if (reason === 'gone') renameSync(`${folder} elsewhere`, folder)
    expect(await pc.backUp()).toMatchObject({ step: 'done', copied: 1, there: 1 })
  }
})

it('counts files that are gone, cannot be read or are too large, and copies the others', async () => {
  const pc = device('some')
  pc.save('Gone.mp4')
  pc.save('Going.mp4')
  pc.save('Locked.mp4')
  pc.save('Kites.mp4')
  rmSync(join(pc.saveFolder, 'Gone.mp4'))
  await pc.choose(newFolder())
  const { add } = pc.target
  pc.target.add = async (...input) => {
    if (input[2] === 'Going.mp4') rmSync(input[0])
    if (input[2] === 'Locked.mp4') throw new Error('EBUSY: resource busy or locked, read')
    return add(...input)
  }
  const state = await pc.backUp()
  expect(state).toMatchObject({ step: 'done', copied: 1, gone: 2, unread: 1, tooLarge: 0 })
  pc.target.add = add

  pc.save('Large.mp4')
  const sizes = vi
    .spyOn(saving, 'savedSizes')
    .mockImplementation((files) =>
      Promise.resolve(files.map((file) => (file.includes('Large') ? FAT_LIMIT + 1 : 9))),
    )
  const takes = vi.spyOn(saving, 'takesLargeFiles').mockResolvedValue(false)
  expect(await pc.backUp()).toMatchObject({ step: 'done', tooLarge: 1 })
  expect(filesOf(pc.settings.backupFolder!)).not.toHaveProperty('Large.mp4')
  sizes.mockRestore()
  takes.mockRestore()
})

it('never replaces a list that it cannot read', async () => {
  const { pc, folder } = await backedUp((pc) => pc.save('Kites.mp4'))
  const good = readFileSync(join(folder, LIST), 'utf8')
  const newer = JSON.stringify({ ...(JSON.parse(good) as object), format: 2 })
  writeFileSync(join(folder, LIST), newer)
  put(folder, 'Grabmux backup (2).json', 'damaged')
  expect(await pc.backUp()).toMatchObject({ step: 'done', copied: 0, there: 1 })
  expect(readFileSync(join(folder, LIST), 'utf8')).toBe(newer)
  expect(readFileSync(join(folder, 'Grabmux backup (2).json'), 'utf8')).toBe('damaged')
  expect((await listIn(folder, 'Grabmux backup (3).json')).history).toHaveLength(1)
  await pc.backUp()
  expect(Object.keys(contentOf(folder))).toHaveLength(4)
})

it('keeps what another PC has in the same backup', async () => {
  const { folder } = await backedUp((pc) => {
    const id = pc.save('Kites.mp4')
    pc.history.collections.change({ do: 'add', name: 'Study', videos: [id] })
    pc.history.collections.put(FAVOURITES.id, [id])
  })
  const other = device('other')
  other.save('Kites.mp4', { id: 'another_0001', title: 'Other kites' })
  put(other.saveFolder, 'Kites.mp4', 'another video')
  await other.choose(folder)
  expect(await other.backUp()).toMatchObject({ copied: 1, there: 0 })
  expect(filesOf(folder)).toEqual({ 'Kites (2).mp4': 'another video', 'Kites.mp4': 'Kites.mp4' })
  const list = await listIn(folder)
  expect(list.collections).toEqual(['Study'])
  expect(list.history).toMatchObject([
    { title: 'Other kites', place: 'Kites (2).mp4' },
    { title: 'Kites', place: 'Kites.mp4', collections: ['Study'], isFavourite: true },
  ])
})

it('refuses a folder that is in the save folder, around it, gone or too full', async () => {
  const pc = device('places')
  pc.save('Sky/Kites.mp4')
  const inEachOther = /^This folder and the save folder lie in each other/
  for (const folder of [pc.saveFolder, join(pc.saveFolder, 'Sky')]) {
    const state = await pc.choose(folder)
    expect(state.problem).toMatch(inEachOther)
    expect(state.folder).toBeNull()
  }
  // The folder of the backup is a new one beside the save folder, so this is fine.
  const outer = join(pc.saveFolder, '..')
  expect(await pc.choose(outer)).toMatchObject({ folder: join(outer, 'Grabmux backup') })

  pc.options.ownFolders = [newFolder('app')]
  expect((await pc.choose(pc.options.ownFolders[0]!)).problem).toMatch(/belongs to Grabmux itself/)

  // The save folder can be another one by now.
  const later = join(newFolder(), 'Grabmux backup')
  await pc.choose(later)
  pc.settings.set({ saveFolder: join(later, 'Videos') })
  expect((await pc.backUp()).problem).toMatch(inEachOther)
  pc.settings.set({ saveFolder: pc.saveFolder })
  rmSync(join(later, '..'), { recursive: true })
  expect((await pc.backUp()).problem).toMatch(/^The backup folder was not found/)

  await pc.choose(newFolder())
  const many = Array.from({ length: 50_001 }, (_, one) => ({ place: `${one}.txt`, bytes: 1 }))
  pc.target.files = () => Promise.resolve(many)
  expect((await pc.backUp()).problem).toMatch(/^This folder has too many files/)
})

it('has nothing to do without a video, a folder or a system that can', async () => {
  const pc = device('empty')
  expect(pc.work.start()).toMatchObject({ step: 'idle', folder: null })
  pc.chosen.folder = null
  expect(await pc.work.chooseFolder()).toMatchObject({ step: 'idle', folder: null })
  await pc.choose(newFolder())
  expect((await pc.backUp()).problem).toMatch(/^There is nothing to back up yet/)
  delete pc.options.backup
  expect(pc.work.start().step).toBe('failed')
  expect(await pc.work.openRestore({ more: false })).toEqual({ status: 'closed' })
})

it('ends with Grabmux, also when the database is closed already', async () => {
  const { pc } = await backedUp((pc) => pc.save('Kites.mp4'))
  pc.database.close()
  await expect(pc.work.end()).resolves.toBeUndefined()
})

it('takes a video along whose folder is deeper than a list may say', async () => {
  const deep = 'a/b/c/d/e/f/g/Kites.mp4'
  const { folder } = await backedUp((pc) => pc.save(deep))
  expect(filesOf(folder)).toEqual({ 'c/d/e/f/g/Kites.mp4': deep })
  const fresh = device('fresh-deep')
  expect(await fresh.restore(folder)).toMatchObject({ copied: 1 })
})

it('copies a file once that two entries have', async () => {
  const { pc, folder } = await backedUp((pc) => {
    pc.save('Kites.mp4')
    pc.save('Kites.mp4', { quality: { kind: 'compatible' } })
  })
  expect(pc.work.state()).toMatchObject({ copied: 1, all: 1 })
  expect(await pc.backUp()).toMatchObject({ copied: 0, there: 1 })
  expect(Object.keys(filesOf(folder))).toEqual(['Kites.mp4'])
})
