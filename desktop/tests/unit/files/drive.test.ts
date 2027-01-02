import * as sync from 'node:fs'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import * as fs from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { folderExists } from '@shared/backend/files/folders'
import { driveNow, driveOf, findDrive } from '../../../src/main/platform/drive'
import { workBase } from '../../../src/main/platform/saving'
import { driveFolder, driveLetter, newFolder, standIn, work } from './drive-stand-in'

vi.mock('node:fs/promises', async (load) => ({ ...(await load<typeof fs>()) }))
vi.mock('node:fs', async (load) => ({ ...(await load<typeof sync>()) }))
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('finds nothing where nothing is, and asks no letter of this PC in a test', async () => {
  const folder = newFolder()
  expect(await driveOf(folder)).toBeNull()
  expect(workBase(folder)).toBe(folder)
  const asked: string[] = []
  const isThere = (one: string) => (asked.push(one), folderExists(one))
  expect(await findDrive(undefined, isThere)).toBeNull()
  expect(asked).toEqual([])
  standIn({ folder: join(folder, 'not there') })
  expect(await findDrive()).toBeNull()
})

it('knows the usual folder and everything in it', async () => {
  const folder = driveFolder()
  expect(await findDrive()).toEqual({ folder, kind: 'folder' })
  mkdirSync(join(folder, 'Grabmux'))
  expect(await driveOf(join(folder, 'Grabmux'))).toBe('folder')
  expect(workBase(join(folder, 'Grabmux'))).toBe(work)
  expect(await driveOf(`${folder} 2`)).toBeNull()
  // The real one counts only while Drive is there.
  standIn({})
  vi.stubEnv('LOCALAPPDATA', newFolder())
  expect(driveNow(join(homedir(), 'My Drive', 'Grabmux'))).toBeNull()
})

it.each(['.tmp.driveupload', '.tmp.drivedownload'])(
  'knows a folder of the PC that Drive copies by %s',
  async (sign) => {
    const folder = newFolder(sign)
    mkdirSync(join(folder, 'Videos', 'Kites'), { recursive: true })
    expect(driveNow(join(folder, 'Videos', 'Kites'))).toBe('folder')
    expect(await driveOf(folder)).toBe('folder')
  },
)

it('knows the letter of Drive by either of its signs', async () => {
  const mine = driveLetter()
  expect(await findDrive()).toEqual({ folder: mine, kind: 'virtual' })
  expect(workBase(mine)).toBe(work)
  const virtual = newFolder('My Drive')
  standIn({ virtual })
  // Anybody can have a folder with this name.
  expect(await driveOf(join(virtual, 'My Drive'))).toBeNull()
  mkdirSync(join(virtual, 'Shared drives'))
  expect(await driveOf(virtual)).toBe('virtual')
})

/** A drive that does not answer before "answerAll". */
function slowDrive() {
  const waiting: (() => void)[] = []
  const isThere = vi.fn((one: string) =>
    one === 'slow'
      ? new Promise<boolean>((done) => waiting.push(() => done(false)))
      : folderExists(one),
  )
  return { isThere, answerAll: () => waiting.splice(0).forEach((answer) => answer()) }
}

it('offers the usual folder first, and does not wait for a drive that never answers', async () => {
  const usual = newFolder('.tmp.driveupload')
  const other = newFolder('.tmp.driveupload')
  expect(await findDrive([usual, other])).toEqual({ folder: usual, kind: 'folder' })
  const { isThere, answerAll } = slowDrive()
  const before = Date.now()
  expect(await findDrive(['slow', other], isThere)).toEqual({ folder: other, kind: 'folder' })
  expect(Date.now() - before).toBeLessThan(4000)
  answerAll()
})

it('asks such a drive only once, however often Settings are opened meanwhile', async () => {
  const other = newFolder('.tmp.driveupload')
  const { isThere, answerAll } = slowDrive()
  const look = () => findDrive(['slow', 'slow', other], isThere)
  // Each open question takes a place from all other files.
  expect(await Promise.all([look(), look()])).toEqual([null, null])
  expect(isThere).toHaveBeenCalledTimes(2)
  const later = look()
  answerAll()
  expect(await later).toEqual({ folder: other, kind: 'folder' })
})

it('asks a drive that is not connected one question', async () => {
  const stat = vi.spyOn(fs, 'stat').mockRejectedValue(new Error('ENOENT'))
  const folder = '\\\\nas\\videos\\Grabmux'
  expect(await driveOf(folder)).toBeNull()
  expect(stat.mock.calls).toEqual([['\\\\nas\\videos\\']])
  // Nor does this one ask again, because it would stop the whole window.
  const exists = vi.spyOn(sync, 'existsSync')
  expect(workBase(folder)).toBe(folder)
  expect(exists).not.toHaveBeenCalled()
})

it('keeps a yes until Grabmux ends, and asks again after a no', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const folder = newFolder()
  expect(await driveOf(folder)).toBeNull()
  mkdirSync(join(folder, '.tmp.driveupload'))
  expect(await driveOf(folder)).toBeNull()
  vi.setSystemTime(Date.now() + 6000)
  // What cannot wait uses the last answer.
  expect(driveNow(folder)).toBeNull()
  expect(await driveOf(folder)).toBe('folder')
  rmSync(folder, { recursive: true })
  expect(await driveOf(join(folder, 'Kites'))).toBe('folder')
  expect(driveNow(folder)).toBe('folder')
})

it('does not remember a no of a drive that is not there yet', async () => {
  const mine = driveLetter()
  const away = `${mine}-away`
  renameSync(mine, away)
  const folder = join(mine, '..', 'later')
  standIn({})
  expect(await driveOf(folder)).toBeNull()
  mkdirSync(join(folder, '.tmp.driveupload'), { recursive: true })
  expect(await driveOf(folder)).toBe('folder')
})

it('writes no folder of the user into a log', () => {
  const platform = join(import.meta.dirname, '../../../src/main/platform')
  for (const file of readdirSync(platform).filter((name) => /^(drive|copy-in)/.test(name))) {
    expect(readFileSync(join(platform, file), 'utf8')).not.toMatch(/console\.|\blog\b/)
  }
})
