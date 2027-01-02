import {
  existsSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import * as fs from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import {
  backupFolderIn,
  folderSource,
  folderTarget,
} from '../../../src/main/settings/backup-folder'
import { contentOf, newFolder, put } from './backup-devices'

vi.mock('node:fs/promises', async (load) => ({ ...(await load<typeof fs>()) }))

const target = folderTarget(() => Promise.resolve(null))
const never = new AbortController().signal
const LONG_AGO = new Date(2020, 1, 1)

it('gives a file its name only when it is complete, and never replaces one', async () => {
  const folder = newFolder()
  const from = put(newFolder(), 'Kites.mp4', Buffer.alloc(9 * 1024 * 1024, 'k'))
  utimesSync(from, LONG_AGO, LONG_AGO)
  const names: string[] = []
  const pieces: number[] = []
  const moved = (bytes: number) => {
    pieces.push(bytes)
    names.push(...readdirSync(join(folder, 'Sky')))
  }
  expect(await target.add(from, folder, 'Sky/Kites.mp4', never, moved)).toBe('Sky/Kites.mp4')
  expect(names).toHaveLength(3)
  for (const name of names) expect(name).toMatch(/^\.grabmux-[0-9a-f]{8}\.part$/)
  expect(pieces.reduce((sum, bytes) => sum + bytes)).toBe(9 * 1024 * 1024)
  expect(statSync(join(folder, 'Sky', 'Kites.mp4')).mtime).toEqual(LONG_AGO)
  const other = put(newFolder(), 'Kites.mp4', 'other')
  expect(await target.add(other, folder, 'sky/kites.mp4', never, () => {})).toBe(
    'sky/kites (2).mp4',
  )
  expect(readdirSync(join(folder, 'Sky')).sort()).toEqual(['Kites.mp4', 'kites (2).mp4'])
})

it('does the same on a drive where a file has only one name', async () => {
  const link = vi.spyOn(fs, 'link').mockRejectedValue(new Error('EPERM: operation not permitted'))
  const folder = newFolder()
  put(folder, 'Kites.mp4', 'first')
  const from = put(newFolder(), 'Kites.mp4', 'second')
  expect(await target.add(from, folder, 'Kites.mp4', never, () => {})).toBe('Kites (2).mp4')
  link.mockRestore()
  expect(contentOf(folder)).toEqual({ 'Kites (2).mp4': 'second', 'Kites.mp4': 'first' })
})

it('writes the list also while Google Drive reads the one from before', async () => {
  const folder = newFolder()
  await target.writeList(folder, 'Grabmux backup.json', 'before')
  const { O_RDWR } = fs.constants
  const alone = await fs.open(join(folder, 'Grabmux backup.json'), O_RDWR | 0x10000000)
  setTimeout(() => void alone.close(), 250)
  await target.writeList(folder, 'Grabmux backup.json', 'after')
  expect(contentOf(folder)).toEqual({ 'Grabmux backup.json': 'after' })
})

it('leaves nothing behind after a stop or an error', async () => {
  const folder = newFolder()
  const from = put(newFolder(), 'Kites.mp4', Buffer.alloc(9 * 1024 * 1024))
  const stopper = new AbortController()
  const stop = () => stopper.abort()
  await expect(target.add(from, folder, 'Kites.mp4', stopper.signal, stop)).rejects.toThrow()
  await expect(target.add(`${from}x`, folder, 'Kites.mp4', never, () => {})).rejects.toThrow()
  const list = () => target.writeList(folder, 'Sky', 'text')
  put(folder, 'Sky/One.mp4', '1')
  await expect(list()).rejects.toThrow()
  expect(contentOf(folder)).toEqual({ 'Sky/One.mp4': '1' })
})

it('deletes unfinished files of long ago, and never lists one', async () => {
  const folder = newFolder()
  const old = put(folder, 'Sky/.grabmux-0a1b2c3d.part', 'half')
  const now = put(folder, '.grabmux-0a1b2c3e.part', 'half')
  const other = put(folder, '.grabmux-mine.part', 'of the user')
  for (const file of [old, other]) utimesSync(file, LONG_AGO, LONG_AGO)
  expect((await folderSource(folder)).files).toHaveLength(1)
  expect(existsSync(old)).toBe(true)
  expect(await target.files(folder, 100, never)).toEqual([
    { place: '.grabmux-mine.part', bytes: 11 },
  ])
  expect([old, now, other].map((file) => existsSync(file))).toEqual([false, true, true])
})

it('looks six folders deep, follows no links and stops after enough files', async () => {
  const folder = newFolder()
  put(folder, 'a/b/c/d/e/Kites.mp4', '1')
  put(folder, 'a/b/c/d/e/f/Deep.mp4', '1')
  const elsewhere = newFolder()
  put(elsewhere, 'Private.mp4', '1')
  symlinkSync(elsewhere, join(folder, 'link'), 'junction')
  expect(await target.files(folder, 100, never)).toEqual([
    { place: 'a/b/c/d/e/Kites.mp4', bytes: 1 },
  ])
  for (let one = 0; one < 5; one++) writeFileSync(join(folder, `${one}.txt`), '')
  expect(await target.files(folder, 3, never)).toHaveLength(5)
  await expect(target.files(join(folder, 'missing'), 3, never)).rejects.toThrow()
  // A folder on a slow network drive must not hold up the end of Grabmux.
  await expect(target.files(folder, 100, AbortSignal.abort())).rejects.toThrow()
})

it('knows which folder is the backup', async () => {
  const folder = newFolder()
  const usual = join(folder, 'Grabmux backup')
  expect(await backupFolderIn(folder)).toBe(usual)
  expect(await backupFolderIn(usual)).toBe(usual)
  // The usual place for a copy that has only the list is Documents, where no videos belong.
  put(folder, 'Grabmux copy 2026-12-31.json', '{}')
  expect(await backupFolderIn(folder)).toBe(usual)
  expect((await folderSource(folder)).files).toHaveLength(1)
  put(usual, 'Kites.mp4', '1')
  expect((await folderSource(folder)).files).toEqual([{ place: 'Kites.mp4', bytes: 1 }])
  put(folder, 'Grabmux backup (2).json', '{}')
  expect(await backupFolderIn(folder)).toBe(folder)
})

it('sees through a link that two folders are the same', async () => {
  const folder = newFolder()
  const link = `${newFolder()}-link`
  symlinkSync(folder, link, 'junction')
  expect(await target.overlaps(join(link, 'Grabmux backup'), folder)).toBe(true)
  expect(await target.overlaps(folder, join(link, 'Videos'))).toBe(true)
  expect(await target.overlaps(join(folder, 'one'), join(folder, 'two'))).toBe(false)
  rmSync(link)
})
