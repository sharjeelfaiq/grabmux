import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as fs from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { FAT_LIMIT } from '@shared/backend/files/folders'
import {
  checkSaveFolder,
  moveWithoutOverwriting,
  takesLargeFiles,
} from '../../../src/main/platform/saving'
import { prepareFolders } from '../../../src/main/platform/program-folder'
import { renameFile } from '../../../src/main/saved/saved-file'
import { driveFolder, driveLetter, newFolder, work } from './drive-stand-in'

vi.mock('node:fs/promises', async (load) => ({ ...(await load<typeof fs>()) }))
afterEach(() => void vi.restoreAllMocks())

const GB = 1024 ** 3
const ALONE = 0x10000000
const newFile = (folder: string, name = 'video.mp4') => {
  writeFileSync(join(folder, name), 'kites')
  return join(folder, name)
}
/** Which files were opened to be written. */
function written() {
  const open = vi.spyOn(fs, 'open')
  return () => open.mock.calls.filter(([, how]) => how !== 'r').map(([file]) => file as string)
}
const roomOf = (sizes: Record<string, number>) => (folder: string) =>
  Promise.resolve(sizes[folder] ?? 0)

it('checks a folder in Drive without making a file there', async () => {
  const [mine, folder] = [driveLetter(), driveFolder()]
  const files = written()
  const write = vi.spyOn(fs, 'writeFile')
  for (const one of [mine, folder]) {
    expect(await checkSaveFolder(one, 1)).toEqual({ ok: true })
    expect(await checkSaveFolder(one, null)).toMatchObject({ warning: expect.anything() as string })
  }
  // The letter takes none over 4 GB, whatever it says. A folder is on a drive of the PC.
  expect(await takesLargeFiles(folder)).toBe(true)
  expect(await takesLargeFiles(mine)).toBe(false)
  expect(files()).toEqual([])
  expect(write).not.toHaveBeenCalled()
  expect(await checkSaveFolder(join(folder, 'gone'), 1)).toMatchObject({
    problem: 'folder-missing',
  })
  expect(await checkSaveFolder(folder, 1, [folder])).toMatchObject({ problem: 'folder-of-app' })
})

it('names the drive of the PC when there is too little room to work', async () => {
  const folder = driveFolder()
  const room = roomOf({ [work]: 2 * GB, [folder]: 100 * GB })
  const check = await checkSaveFolder(folder, 6 * GB, [], room)
  expect(check).toMatchObject({ ok: false, problem: 'not-enough-space' })
  expect(!check.ok && check.message).toMatch(
    /^Not enough space on drive [A-Z]:\. While the save folder is in Google Drive, Grabmux works there first\. This needs about 6\.0 GB, and 2\.0 GB is free\. Free some space or choose a lower quality\.$/,
  )
})

it('needs half of it on the letter of Drive, where only the finished file goes', async () => {
  const mine = driveLetter()
  const room = (there: number) => roomOf({ [work]: 6 * GB, [mine]: there })
  expect(await checkSaveFolder(mine, 6 * GB, [], room(3 * GB))).toEqual({ ok: true })
  const check = await checkSaveFolder(mine, 6 * GB, [], room(2 * GB))
  expect(!check.ok && check.message).toContain('this needs about 3.0 GB, and 2.0 GB is free')
  // In a folder on the same drive as the work, the file is only moved.
  const folder = driveFolder()
  expect(await checkSaveFolder(folder, 6 * GB, [], room(0))).toEqual({ ok: true })
})

it('moves a file into a folder on the same drive, and copies it to the letter', async () => {
  const folder = driveFolder()
  const files = written()
  const source = newFile(work)
  expect(await moveWithoutOverwriting(source, folder, 'Kites', '.mp4')).toBe(
    join(folder, 'Kites.mp4'),
  )
  expect(files()).toEqual([])
  const mine = driveLetter()
  mkdirSync(join(mine, 'Sky'))
  newFile(join(mine, 'Sky'), 'kites.mp4')
  const file = await moveWithoutOverwriting(newFile(work), join(mine, 'Sky'), 'Kites', '.mp4')
  expect(file).toBe(join(mine, 'Sky', 'Kites (2).mp4'))
  expect(files()).toEqual([expect.stringMatching(/Sky.\.grabmux-[0-9a-f]{8}\.part$/)])
  expect(readFileSync(file, 'utf8')).toBe('kites')
  expect(readdirSync(work)).toEqual([])
})

it('copies the file if the folder leads to another drive', async () => {
  const folder = driveFolder()
  const { link } = await vi.importActual<typeof fs>('node:fs/promises')
  vi.spyOn(fs, 'link')
    .mockRejectedValueOnce(Object.assign(new Error('EXDEV'), { code: 'EXDEV' }))
    .mockImplementation(link)
  await moveWithoutOverwriting(newFile(work), folder, 'Kites', '.mp4')
  expect(readdirSync(folder)).toEqual(['Kites.mp4'])
  expect(readdirSync(work)).toEqual([])
})

it('keeps a file over 4 GB on the PC when Drive would not take it', async () => {
  const mine = driveLetter()
  const source = newFile(work)
  const { stat } = await vi.importActual<typeof fs>('node:fs/promises')
  vi.spyOn(fs, 'stat').mockImplementation(async (path) =>
    Object.assign(await stat(path), path === source && { size: FAT_LIMIT + 1 }),
  )
  const error: unknown = await moveWithoutOverwriting(source, mine, 'Kites', '.mp4').catch(
    (error: unknown) => error,
  )
  expect(classifyFailure(String(error))).toBe('file-too-large')
  expect(readdirSync(mine)).toEqual([])
  expect(existsSync(source)).toBe(true)
  await fs.rm(source)
})

it('gives a saved file another name without copying it', async () => {
  for (const folder of [driveFolder(), driveLetter()]) {
    const files = written()
    const file = newFile(folder, 'Kites.mp4')
    const answer = await renameFile(file, Date.now(), 'Two kites')
    expect(answer).toEqual({ file: join(folder, 'Two kites.mp4') })
    expect(files()).toEqual([])
    const other = await fs.open(join(folder, 'Two kites.mp4'), fs.constants.O_RDWR | ALONE)
    expect(await renameFile(join(folder, 'Two kites.mp4'), Date.now(), 'Kites')).toBe('refused')
    await other.close()
    expect(readdirSync(folder)).toEqual(['Two kites.mp4'])
    vi.restoreAllMocks()
  }
})

it('makes the folder for its work at the start, and deletes what was left there', async () => {
  const data = newFolder()
  const left = newFile(newFolder(), '.grabmux-0a1b2c3d.part')
  mkdirSync(join(data, 'work'))
  writeFileSync(join(data, 'work', 'copy-0a1b2c3d.txt'), left)
  // An unfinished download goes on from there, so it stays.
  mkdirSync(join(data, 'work', '.grabmux-0a1b2c3e'))
  prepareFolders(data, false)
  await expect.poll(() => readdirSync(join(data, 'work'))).toEqual(['.grabmux-0a1b2c3e'])
  expect(existsSync(left)).toBe(false)
  prepareFolders(newFolder(), false)
})
