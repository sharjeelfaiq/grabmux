import { existsSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { expect, it, vi } from 'vitest'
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
} from './backup-devices'

// Anybody can make a backup, and send it to somebody.

vi.mock('@shared/backend/settings/is-media', () => ({
  isMedia: (_program: string, path: string) =>
    Promise.resolve(!readFileSync(path, 'utf8').startsWith('<')),
}))

it('puts nothing outside the save folder, whatever the list says', async () => {
  const { folder } = await backedUp((pc) => {
    for (let video = 0; video < 8; video++) pc.save(`Kites ${video}.mp4`)
  })
  const places = [
    ...['../../Kites 7.mp4', 'C:\\Kites 6.mp4', '/Kites 5.mp4', 'a/../../Kites 4.mp4'],
    ...['con/Kites 3.mp4', '.hidden/Kites 2.mp4', 'Kites 1.mp4:x.mp4', 'nul.mp4'],
  ]
  put(folder, 'nul_.mp4', 'Kites 0.mp4')
  await changeList(folder, ({ history }) =>
    history.forEach((entry, index) => (entry.place = places[index]!)),
  )
  const fresh = device('outside')
  const around = dirname(fresh.saveFolder)
  const before = Object.keys(contentOf(around)).length
  // Only the two in folders with odd names have a place that makes sense.
  expect(await fresh.restore(folder)).toMatchObject({ copied: 2, missing: 6 })
  expect(Object.keys(contentOf(fresh.saveFolder))).toEqual([
    ...['_con/Kites 3.mp4', 'hidden/Kites 2.mp4'],
  ])
  expect(Object.keys(contentOf(around))).toHaveLength(before + 2)
})

it('never takes a file for its own that only the list calls so', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save('Holiday.mp4')
    pc.save({ 'Boats/One.mp4': '1', 'Boats/Two.mp4': '22' }, { title: 'Boats' })
  })
  rmSync(join(folder, 'Holiday.mp4'))
  rmSync(join(folder, 'Boats', 'Two.mp4'))
  const fresh = device('mine')
  // Files of the user, one with the same size and one with another.
  const holiday = put(fresh.saveFolder, 'Holiday.mp4', 'my own one.')
  const two = put(fresh.saveFolder, 'Boats/Two.mp4', 'my own two')
  expect(await fresh.restore(folder)).toMatchObject({ copied: 1 })
  const bin = vi.fn((file: string) => Promise.resolve(rmSync(file)))
  for (const { file, files, isCopied } of fresh.history.list()) {
    expect(isCopied).toBe(true)
    const all = (files ?? [{ file }]).map((one) => one.file)
    expect(all).not.toContain(two)
  }
  expect(readFileSync(holiday, 'utf8')).toBe('my own one.')
  // A whole entry of Grabmux has only files that the restore placed itself.
  const { folder: good } = await backedUp((pc) => pc.save('Holiday.mp4', { title: 'Mine' }))
  await fresh.restore(good)
  const [mine] = fresh.byTitle('Mine')
  expect(basename(mine!.file)).toBe('Holiday (2).mp4')
  expect(await deleteFile(mine!.file, mine!.savedAt, bin)).toBe('deleted')
  expect(existsSync(holiday)).toBe(true)
})

it('leaves out what is no video, sound or picture', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save('Kites.mp4')
    pc.save({ 'Page.mp4': '<html>' })
    pc.save({ 'Photo.jpg': '<!DOCTYPE html>' })
  })
  // The list names a program, and there is one with the name of a video.
  put(folder, 'Setup.exe', '<program')
  await changeList(folder, ({ history }) => {
    history.push({
      ...history[0]!,
      ...{ videoId: 'setup_00001', title: 'Setup', place: 'Setup.exe', bytes: 8 },
    })
  })
  const fresh = device('no-media')
  expect(await fresh.open(folder)).toMatchObject({ videos: 4, ready: 3, missing: 1 })
  expect(await fresh.restore(folder)).toMatchObject({ copied: 1, refused: 2, missing: 1 })
  expect(contentOf(fresh.saveFolder)).toEqual({ 'Kites.mp4': 'Kites.mp4' })
  expect(fresh.history.list().filter(({ isCopied }) => !isCopied)).toHaveLength(1)
})

it('copies a file once that a list names many times', async () => {
  const { folder } = await backedUp((pc) =>
    pc.save({ 'Boats/One.mp4': '1', 'Boats/Two.mp4': '22' }),
  )
  await changeList(folder, ({ history: [entry] }) => {
    entry!.files = Array.from({ length: 1000 }, () => ({ ...entry!.files![0]! }))
  })
  const fresh = device('many')
  expect(await fresh.open(folder)).toMatchObject({ ready: 1, bytes: 1 })
  expect(await fresh.restore(folder)).toMatchObject({ copied: 1, bytes: 1 })
  expect(contentOf(fresh.saveFolder)).toEqual({ 'Boats/One.mp4': '1' })
})

it('follows no links, in a backup that is read and in one that is written', async () => {
  const secret = newFolder('secret')
  put(secret, 'Private.mp4', 'private')
  const { pc, folder } = await backedUp((pc) => pc.save({ 'Sky/Private.mp4': 'private' }))
  rmSync(join(folder, 'Sky'), { recursive: true })
  symlinkSync(secret, join(folder, 'Sky'), 'junction')
  const fresh = device('links')
  expect(await fresh.open(folder)).toMatchObject({ videos: 1, ready: 0, missing: 1 })
  // What a link hides is not in the backup.
  rmSync(join(folder, 'Sky'))
  expect(await pc.backUp()).toMatchObject({ copied: 1 })
  expect(filesOf(folder)).toEqual({ 'Sky/Private.mp4': 'private' })
})

it('takes only what makes sense from a list with wrong values', async () => {
  const { folder } = await backedUp((pc) => {
    pc.save('Kites.mp4')
    pc.save('Boats.mp4')
  })
  await changeList(folder, ({ history }) => {
    Object.assign(history[0]!, { bytes: -5, collections: [1], quality: { kind: 'best' } })
    Object.assign(history[1]!, { videoId: '../../evil', place: 7 })
  })
  const fresh = device('wrong')
  expect(await fresh.restore(folder)).toMatchObject({ copied: 1 })
  expect(contentOf(fresh.saveFolder)).toEqual({ 'Boats.mp4': 'Boats.mp4' })

  const text = readFileSync(join(folder, LIST), 'utf8')
  writeFileSync(join(folder, LIST), text.replace('"content":{', '"content":{"more":1,'))
  expect(await fresh.open(folder)).toMatchObject({ status: 'refused' })
})
