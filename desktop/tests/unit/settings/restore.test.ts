import { existsSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { FAVOURITES, requests } from '@shared/api'
import * as saving from '@platform/saving'
import { FAT_LIMIT } from '@shared/backend/files/folders'
import { deleteFile } from '../../../src/main/saved/saved-file'
import {
  backedUp,
  changeList,
  contentOf,
  device,
  filesOf,
  LIST,
  newFolder,
  put,
  type Device,
} from './backup-devices'

vi.mock('@platform/saving', async (load) => ({ ...(await load<typeof saving>()) }))
// The real one is in tests/engine.
vi.mock('@shared/backend/settings/is-media', () => ({
  isMedia: (_program: string, path: string) =>
    Promise.resolve(!readFileSync(path, 'utf8').startsWith('<')),
}))

const BOATS = { id: 'boats_00001', title: 'Boats' }
const kites = (pc: Device) => {
  const id = pc.save('Sky/Kites.mp4')
  pc.history.collections.change({ do: 'add', name: 'Study', videos: [id] })
  pc.history.collections.put(FAVOURITES.id, [id])
  pc.save({ 'Boats/One.mp4': '1', 'Boats/Two.mp4': '22', 'Boats/Boats.txt': 'words' })
  pc.save('Photo.jpg')
}

it('brings everything to an empty device, and a second time nothing', async () => {
  const { folder } = await backedUp(kites)
  const fresh = device('fresh')
  const reply = await fresh.open(folder)
  expect(reply).toMatchObject({
    ...{ status: 'ok', system: 'Windows', videos: 3, here: 0, ready: 3, bytes: 25 },
    ...{ missing: 0, listed: 0, changed: 0, badLists: 0 },
  })
  expect(requests['restore:open'].output.parse(reply)).toEqual(reply)
  expect(contentOf(fresh.saveFolder)).toEqual({})
  expect(fresh.history.count).toBe(0)

  fresh.work.startRestore()
  expect(await fresh.ended()).toMatchObject({
    ...{ what: 'restore', step: 'done', all: 3, done: 3, copied: 3 },
    ...{ missing: 0, refused: 0, unread: 0, bytes: 25, total: 25, lastAt: null },
  })
  expect(fresh.awake).toEqual([true, false])
  const files = {
    'Boats/One.mp4': '1',
    'Boats/Two.mp4': '22',
    'Photo.jpg': 'Photo.jpg',
    'Sky/Kites.mp4': 'Sky/Kites.mp4',
  }
  expect(contentOf(fresh.saveFolder)).toEqual(files)
  expect(readdirSync(fresh.saveFolder)).not.toContain('.grabmux-restored')
  expect(fresh.history.list().map(({ title, isCopied }) => [title, isCopied])).toEqual([
    ['Photo', false],
    ['One', false],
    ['Kites', false],
  ])
  const [kite] = fresh.byTitle('Kites')
  expect(kite).toMatchObject({ file: join(fresh.saveFolder, 'Sky', 'Kites.mp4'), isBackedUp: true })
  expect(kite!.collections).toHaveLength(2)

  expect(await fresh.open(folder)).toMatchObject({ videos: 3, here: 3, ready: 0, missing: 0 })
  expect(await fresh.restore(folder)).toMatchObject({ step: 'done', copied: 0 })
  expect(contentOf(fresh.saveFolder)).toEqual(files)
  expect(fresh.history.count).toBe(3)
})

it('can delete what it brought back, and nothing else', async () => {
  const { folder } = await backedUp((pc) => pc.save('Kites.mp4'))
  const fresh = device('deletes')
  put(fresh.saveFolder, 'Kites.mp4', 'a file of the user')
  await fresh.restore(folder)
  const [kite] = fresh.byTitle('Kites')
  expect(kite!.file).toBe(join(fresh.saveFolder, 'Kites (2).mp4'))
  const bin = (file: string) => Promise.resolve(rmSync(file))
  expect(await deleteFile(kite!.file, kite!.savedAt, bin)).toBe('deleted')
  expect(contentOf(fresh.saveFolder)).toEqual({ 'Kites.mp4': 'a file of the user' })
})

it('knows a video that was saved here again, and two copies as two', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save('Kites.mp4', { title: 'Kites', at: 1000 })
    pc.save('Kites (2).mp4', { title: 'Kites', at: 2000 })
    pc.save('Stream.mp4', { title: 'Stream', seconds: 60, at: 3000 })
    pc.save('Stream (2).mp4', { title: 'Stream', seconds: 600, at: 4000 })
  })
  const again = device('again')
  again.save('Mine.mp4', { title: 'Kites' })
  again.save('Stream.mp4', { title: 'Stream', seconds: 61 })
  expect(await again.open(folder)).toMatchObject({ videos: 4, here: 2, ready: 2 })
  await again.restore(folder)
  expect(Object.keys(contentOf(again.saveFolder))).toEqual([
    ...['Kites.mp4', 'Mine.mp4', 'Stream (2).mp4', 'Stream.mp4'],
  ])
  expect(again.history.count).toBe(4)
  expect(await again.open(folder)).toMatchObject({ here: 4, ready: 0 })
})

it('doubles nothing when the clock of the other device was ahead', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save('Kites.mp4', { title: 'Kites', at: Date.now() + 1e9 })
    pc.save('Boats.mp4')
  })
  const fresh = device('behind')
  expect(await fresh.restore(folder)).toMatchObject({ copied: 2 })
  expect(await fresh.open(folder)).toMatchObject({ here: 2, ready: 0 })
  expect(await fresh.restore(folder)).toMatchObject({ copied: 0 })
  expect(fresh.history.count).toBe(2)
})

it('gives an entry its file back when that was deleted, and makes no second one', async () => {
  const { pc, folder } = await backedUp(kites)
  const { id, collections } = pc.byTitle('Kites')[0]!
  rmSync(join(pc.saveFolder, 'Sky'), { recursive: true })
  rmSync(join(pc.saveFolder, 'Boats', 'Two.mp4'))
  expect(await pc.open(folder)).toMatchObject({ videos: 3, here: 1, ready: 2, bytes: 15 })
  expect(await pc.restore(folder)).toMatchObject({ step: 'done', copied: 2 })
  expect(pc.history.count).toBe(3)
  expect(pc.byTitle('Kites')).toMatchObject([
    { id, collections, isCopied: false, file: join(pc.saveFolder, 'Sky', 'Kites.mp4') },
  ])
  expect(readFileSync(join(pc.saveFolder, 'Boats', 'Two.mp4'), 'utf8')).toBe('22')
  // The one that was there is not copied beside itself.
  expect(readdirSync(join(pc.saveFolder, 'Boats')).sort()).toEqual([
    ...['Boats.txt', 'One.mp4', 'Two.mp4'],
  ])
})

it('does not say that a video is here whose files are gone', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save({ 'Boats/One.mp4': '1', 'Boats/Two.mp4': '22', 'Boats/Three.mp4': '333' }, BOATS)
    pc.save({ 'Words.txt': 'words' })
  })
  // The same video had fewer chapters when it was saved here.
  const pc = device('fewer')
  pc.save({ 'Old/One.mp4': '1', 'Old/Two.mp4': '22' }, BOATS)
  expect(await pc.open(folder)).toMatchObject({ here: 1, ready: 0, missing: 1 })
  rmSync(join(pc.saveFolder, 'Old'), { recursive: true })
  expect(await pc.open(folder)).toMatchObject({ here: 0, ready: 1, missing: 1, listed: 0 })
  expect(await pc.restore(folder)).toMatchObject({ copied: 1, missing: 1 })
  expect(Object.keys(contentOf(pc.saveFolder))).toHaveLength(3)
  // Nothing but a text was saved, and a backup has none.
  expect(await pc.open(folder)).toMatchObject({ here: 1, ready: 0, missing: 1, listed: 1 })
})

it('goes on after a stop, with the whole list in place', async () => {
  const { folder } = await backedUp((pc) => {
    for (let video = 0; video < 5; video++) pc.save(`Kites ${video}.mp4`)
  })
  const fresh = device('stopped')
  await fresh.open(folder)
  const real = saving.moveWithoutOverwriting
  const place = vi.spyOn(saving, 'moveWithoutOverwriting')
  let moved = 0
  place.mockImplementation(async (...input) => {
    if (++moved === 2) void fresh.work.stop()
    return real(...input)
  })
  fresh.work.startRestore()
  const state = await fresh.ended()
  place.mockRestore()
  expect(state).toMatchObject({ step: 'stopped', copied: 2, all: 5, problem: null })
  expect(fresh.history.count).toBe(5)
  expect(Object.keys(contentOf(fresh.saveFolder))).toHaveLength(2)
  expect(await fresh.open(folder)).toMatchObject({ here: 2, ready: 3, missing: 0 })
  expect(await fresh.restore(folder)).toMatchObject({ step: 'done', copied: 3 })
  expect(fresh.history.count).toBe(5)
  expect(Object.keys(contentOf(fresh.saveFolder))).toHaveLength(5)
})

it('finds a file that a crash left between its place and the list', async () => {
  const { folder } = await backedUp((pc) => pc.save('Sky/Kites.mp4'))
  const fresh = device('crashed')
  const file = put(fresh.saveFolder, 'Sky/Kites.mp4', 'Sky/Kites.mp4')
  put(fresh.saveFolder, '.grabmux-restored/0', 'half')
  expect(await fresh.open(folder)).toMatchObject({ here: 1, ready: 0 })
  await fresh.restore(folder)
  // Nothing says who put it there, so Grabmux does not delete it.
  expect(fresh.byTitle('Kites')).toMatchObject([{ file, isCopied: true }])
  expect(Object.keys(contentOf(fresh.saveFolder))).toContain('Sky/Kites.mp4')
  expect(existsSync(join(fresh.saveFolder, 'Sky', 'Kites (2).mp4'))).toBe(false)
})

it('brings the chapters that are there, and says what is missing or changed', async () => {
  const { folder } = await backedUp((pc) => {
    kites(pc)
    pc.save('Gone.mp4')
    pc.save('Changed.mp4')
  })
  rmSync(join(folder, 'Boats', 'One.mp4'))
  rmSync(join(folder, 'Gone.mp4'))
  put(folder, 'Changed.mp4', 'something else')
  const fresh = device('partly')
  const reply = { videos: 5, here: 0, ready: 3, missing: 2, listed: 0, changed: 1 }
  expect(await fresh.open(folder)).toMatchObject(reply)
  expect(await fresh.restore(folder)).toMatchObject({ copied: 3, missing: 2 })
  expect(Object.keys(contentOf(fresh.saveFolder))).toEqual([
    ...['Boats/Two.mp4', 'Photo.jpg', 'Sky/Kites.mp4'],
  ])
  // Not all of it came, so its files are not deleted with it.
  expect(fresh.byTitle('One')).toMatchObject([{ isCopied: true }])
  expect(await fresh.open(folder)).toMatchObject({ here: 2, ready: 0, missing: 3, listed: 3 })
})

it('says before anything is copied when there is too little room', async () => {
  const { folder } = await backedUp(kites)
  const fresh = device('no-room')
  const free = vi.spyOn(saving, 'freeBytesFor').mockResolvedValue(24)
  const state = await fresh.restore(folder)
  free.mockRestore()
  expect(state).toMatchObject({ step: 'failed', copied: 0 })
  expect(state.problem).toMatch(/^Not enough space on this PC: .*Nothing was copied/)
  expect(contentOf(fresh.saveFolder)).toEqual({})
  expect(fresh.history.count).toBe(0)

  const missing = device('no-folder')
  rmSync(missing.saveFolder, { recursive: true })
  expect((await missing.restore(folder)).problem).toMatch(/^The folder .* was not found/)
})

it('ends when the drive is full, the save folder or the backup is gone', async () => {
  for (const [reason, words] of [
    ['full', /^The drive of the save folder is full\. 1 of 3 videos were restored\./],
    ['gone', /^The save folder was not found any more\. 1 of 3 videos were restored\./],
    ['source', /^The backup cannot be read any more\. 1 of 3 videos were restored\./],
  ] as const) {
    const { folder } = await backedUp((pc) => {
      for (let video = 0; video < 3; video++) pc.save(`Kites ${video}.mp4`)
    })
    const fresh = device(reason)
    const real = saving.moveWithoutOverwriting
    const place = vi.spyOn(saving, 'moveWithoutOverwriting')
    let moved = 0
    place.mockImplementation(async (...input) => {
      if (reason === 'source') rmSync(folder, { recursive: true, force: true })
      if (++moved < 2) return real(...input)
      if (reason === 'full') throw new Error('ENOSPC: no space left on device, rename')
      rmSync(fresh.saveFolder, { recursive: true })
      return real(...input)
    })
    const state = await fresh.restore(folder)
    place.mockRestore()
    expect(state).toMatchObject({ step: 'failed', copied: 1 })
    expect(state.problem).toMatch(words)
    if (reason === 'gone') continue
    expect(Object.keys(contentOf(fresh.saveFolder))).toHaveLength(1)
    expect(fresh.history.count).toBe(3)
  }
})

it('leaves out a file over 4 GB where the drive takes none, and brings the others', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save('Kites.mp4')
    pc.save('Large.mp4')
  })
  await changeList(folder, ({ history }) => {
    history.find(({ title }) => title === 'Large')!.bytes = FAT_LIMIT + 1
  })
  const fresh = device('small-files')
  const pickSource = fresh.options.backup!.pickSource
  fresh.options.backup!.pickSource = async () => {
    const source = (await pickSource())!
    const files = source.files.map((one) =>
      one.place === 'Large.mp4' ? { ...one, bytes: FAT_LIMIT + 1 } : one,
    )
    return { ...source, files }
  }
  const takes = vi.spyOn(saving, 'takesLargeFiles').mockResolvedValue(false)
  const free = vi.spyOn(saving, 'freeBytesFor').mockResolvedValue(null)
  expect(await fresh.restore(folder)).toMatchObject({ step: 'done', copied: 1, tooLarge: 1 })
  takes.mockRestore()
  free.mockRestore()
  expect(contentOf(fresh.saveFolder)).toEqual({ 'Kites.mp4': 'Kites.mp4' })
})

it('goes on with the next video when one cannot be read', async () => {
  const { folder } = await backedUp(kites)
  const fresh = device('unread')
  const pickSource = fresh.options.backup!.pickSource
  fresh.options.backup!.pickSource = async () => {
    const source = (await pickSource())!
    const copy: typeof source.copy = async (index, to, signal) => {
      if (source.files[index]!.place.includes('One')) throw new Error('EIO: i/o error, read')
      return source.copy(index, to, signal)
    }
    return { ...source, copy }
  }
  expect(await fresh.restore(folder)).toMatchObject({ step: 'done', copied: 3, unread: 1 })
  expect(Object.keys(contentOf(fresh.saveFolder))).toHaveLength(3)
})

it('refuses a folder without a list, and one with a damaged or a newer one', async () => {
  const fresh = device('refusing')
  const folder = newFolder()
  put(folder, 'Kites.mp4', 'video')
  const messageOf = async () => {
    const reply = await fresh.open(folder)
    return reply.status === 'refused' ? reply.message : reply.status
  }
  expect(await messageOf()).toMatch(/^There is no list from Grabmux in this folder/)
  put(folder, 'package.json', '{}')
  expect(await messageOf()).toMatch(/^There is no list from Grabmux in this folder/)
  put(folder, LIST, '{}')
  expect(await messageOf()).toContain('damaged')
  const { folder: good } = await backedUp((pc) => pc.save('Kites.mp4'))
  const text = readFileSync(join(good, LIST), 'utf8')
  put(folder, LIST, JSON.stringify({ ...(JSON.parse(text) as object), format: 2 }))
  expect(await messageOf()).toContain('newer version')
  put(folder, LIST, 'x'.repeat(32 * 1024 * 1024 + 1))
  expect(await messageOf()).toMatch(/could not be read/)
  fresh.chosen.folder = null
  expect(await fresh.work.openRestore({ more: false })).toEqual({ status: 'closed' })
  expect(fresh.work.startRestore().step).toBe('looking')
  expect(await fresh.ended()).toMatchObject({ step: 'failed' })

  // A copy of the list that the user has called something else.
  rmSync(join(folder, LIST))
  put(folder, 'my list.json', text)
  put(folder, 'Kites.mp4', 'Kites.mp4')
  expect(await fresh.restore(folder)).toMatchObject({ copied: 1 })
})

it('brings the flat backup of a phone with several lists, and one of the lists is damaged', async () => {
  const phone = device('phone')
  const folder = newFolder('flat')
  const handOver = async (name: string) => {
    const list = newFolder('list')
    await phone.choose(list)
    await phone.backUp()
    await changeList(phone.settings.backupFolder!, (list) => (list.system = 'Android'))
    renameSync(join(phone.settings.backupFolder!, LIST), join(folder, name))
  }
  phone.save('Kites.mp4', { title: 'Kites' })
  phone.save({ 'One.mp4': '1', 'Two.mp4': '22', 'Boats.txt': 'words' }, { title: 'Boats' })
  put(folder, 'Kites.mp4', 'Kites.mp4')
  put(folder, 'One.mp4', '1')
  put(folder, 'Two.mp4', '22')
  await handOver('Grabmux backup 2026-12-30 20.15.json')
  // It was renamed after its file was handed over, and another one had this name then.
  const [kite] = phone.byTitle('Kites')
  const file = join(phone.saveFolder, 'Dragons.mp4')
  renameSync(kite!.file, file)
  phone.history.rename(kite!.id, { quality: kite!.quality, file, files: undefined })
  phone.save('Kites.mp4', { title: 'Others', id: 'others_00001' })
  put(phone.saveFolder, 'Kites.mp4', 'another video')
  put(folder, 'Kites (1).mp4', 'another video')
  await handOver('Grabmux backup 2026-12-31 20.15.json')
  put(folder, 'Grabmux backup 2026-12-31 21.00.json', 'cut off')

  const pc = device('pc')
  expect(await pc.open(folder)).toMatchObject({
    ...{ system: 'Android', videos: 3, ready: 3, missing: 0, changed: 0, badLists: 1 },
  })
  expect(await pc.restore(folder)).toMatchObject({ step: 'done', copied: 3 })
  expect(contentOf(pc.saveFolder)).toEqual({
    'Boats/One.mp4': '1',
    'Boats/Two.mp4': '22',
    'Dragons.mp4': 'Kites.mp4',
    'Kites.mp4': 'another video',
  })
  expect(pc.history.list().every(({ isCopied }) => !isCopied)).toBe(true)
})

it('reads a list of version 1.6.0 without sizes', async () => {
  const { folder } = await backedUp(kites)
  await changeList(folder, ({ history }) => {
    for (const entry of history) {
      delete entry.bytes
      entry.files?.forEach((file) => delete file.bytes)
    }
  })
  const fresh = device('old-list')
  expect(await fresh.open(folder)).toMatchObject({ ready: 3, bytes: 25 })
  expect(await fresh.restore(folder)).toMatchObject({ copied: 3 })
  expect(Object.keys(contentOf(fresh.saveFolder))).toHaveLength(4)
})

it('adds files that were chosen later to those chosen first', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save('Kites.mp4')
    pc.save('Boats.mp4')
  })
  const rest = newFolder('rest')
  renameSync(join(folder, 'Boats.mp4'), join(rest, 'Boats.mp4'))
  const fresh = device('more')
  expect(await fresh.open(folder)).toMatchObject({ ready: 1, missing: 1 })
  expect(await fresh.open(rest, true)).toMatchObject({ ready: 2, missing: 0 })
  fresh.work.startRestore()
  expect(await fresh.ended()).toMatchObject({ copied: 2 })
  expect(Object.keys(contentOf(fresh.saveFolder))).toEqual(['Boats.mp4', 'Kites.mp4'])
  expect(filesOf(rest)).toEqual({ 'Boats.mp4': 'Boats.mp4' })
})

it('takes the files back if the entry was removed or cannot be written', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save('Kites.mp4')
    pc.save('Boats.mp4')
  })
  const fresh = device('removed')
  const real = fresh.history.restored.bind(fresh.history)
  const restored = vi.spyOn(fresh.history, 'restored')
  restored.mockImplementationOnce(() => false)
  restored.mockImplementationOnce(() => {
    throw new Error('SQLITE_IOERR')
  })
  expect(await fresh.restore(folder)).toMatchObject({ step: 'done', copied: 0, unread: 1 })
  expect(contentOf(fresh.saveFolder)).toEqual({})
  restored.mockImplementation(real)
  expect(await fresh.restore(folder)).toMatchObject({ copied: 2 })
})

it('backs up and restores a thousand videos without mixing them up', async () => {
  const { pc, folder } = await backedUp((pc) => {
    for (let video = 0; video < 1000; video++) {
      pc.save({ [`Channel ${video % 9}/Kites ${video}.mp4`]: `video ${video}` })
    }
  })
  expect(pc.work.state()).toMatchObject({ copied: 1000 })
  const fresh = device('thousand')
  expect(await fresh.open(folder)).toMatchObject({ videos: 1000, ready: 1000 })
  expect(await fresh.restore(folder)).toMatchObject({ step: 'done', copied: 1000, unread: 0 })
  expect(contentOf(fresh.saveFolder)).toEqual(contentOf(pc.saveFolder))
  for (const { title, file } of fresh.history.list()) {
    expect(readFileSync(file, 'utf8')).toBe(`video ${title.replace('Kites ', '')}`)
  }
  expect(await fresh.open(folder)).toMatchObject({ here: 1000 })
}, 120_000)
