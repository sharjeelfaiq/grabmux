import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { requests } from '@shared/api'
import * as saving from '@platform/saving'
import {
  findDrive,
  resetSaveFolder,
  saveInDrive,
  withFolderState,
} from '@shared/backend/settings/user-settings'
import * as folders from '@shared/backend/files/folders'
import { driveFolder, driveLetter, standIn, work } from '../files/drive-stand-in'
import { backedUp, contentOf, device, filesOf, LIST, newFolder, put } from './backup-devices'

vi.mock('@shared/backend/files/folders', async (load) => ({
  ...(await load<typeof folders>()),
}))
vi.mock('@platform/saving', async (load) => ({ ...(await load<typeof saving>()) }))
vi.mock('@shared/backend/settings/is-media', () => ({
  isMedia: (_program: string, path: string) =>
    Promise.resolve(readFileSync(path, 'utf8') === 'Sky/Kites.mp4'),
}))
afterEach(() => void vi.restoreAllMocks())

const GB = 1024 ** 3

it('makes a folder for the backup in Google Drive, and says that Drive copies it', async () => {
  const pc = device('pc')
  pc.save({ 'Sky/Kites.mp4': '<kites' })
  const folder = driveFolder()
  // A phone has put its list between other files of the user. They are not a part of the backup of this PC.
  put(folder, 'Grabmux backup 2026-12-31 20.15.json', '{}')
  const state = await pc.work.chooseFolder(true)
  const backup = join(folder, 'Grabmux backup')
  expect(state).toMatchObject({ step: 'idle', folder: backup, drive: 'folder' })
  expect(requests['backup:choose-folder'].output.parse(state)).toEqual(state)
  expect(await pc.backUp()).toMatchObject({ step: 'done', copied: 1, drive: 'folder' })
  expect(Object.keys(contentOf(backup))).toEqual([LIST, 'Sky/Kites.mp4'])
  expect(readdirSync(work)).toEqual([])
  // Another folder is not in Drive.
  expect(await pc.choose(newFolder())).toMatchObject({ drive: null })
})

it('says so when Drive is gone, and keeps the folder from before', async () => {
  const pc = device('pc')
  const { folder } = await pc.choose(newFolder())
  expect(await pc.work.chooseFolder(true)).toMatchObject({
    ...{ step: 'failed', folder, drive: null },
    problem: expect.stringMatching(/^The backup folder was not found\./) as string,
  })
  // Whoever closes the picker has changed nothing.
  pc.chosen.folder = null
  expect(await pc.work.chooseFolder()).toMatchObject({ folder })
})

it('leaves out files over 4 GB on the letter of Drive, and asks the drive nothing', async () => {
  const pc = device('pc')
  pc.save('Kites.mp4')
  const mine = driveLetter()
  await pc.work.chooseFolder(true)
  const item = pc.history.list()[0]!
  vi.spyOn(saving, 'savedSizes').mockImplementation((files) =>
    Promise.resolve(files.map((file) => (file === item.file ? 5 * GB : null))),
  )
  expect(await pc.backUp()).toMatchObject({ step: 'done', copied: 0, tooLarge: 1 })
  expect(filesOf(join(mine, 'Grabmux backup'))).toEqual({})
})

it('offers Google Drive only where it was found, and saves in a folder of its own there', async () => {
  const { settings, options, saveFolder } = device('pc')
  expect(await findDrive(options)).toBeNull()
  expect(await findDrive({})).toBeNull()
  await expect(saveInDrive(options)).rejects.toThrow('not there')
  expect(settings.get().saveFolder).toBe(saveFolder)
  const mine = driveLetter()
  expect(await findDrive(options)).toEqual({ folder: mine, kind: 'virtual' })
  const folder = join(mine, 'Grabmux')
  expect(await saveInDrive(options)).toMatchObject({
    ...{ saveFolder: folder, saveFolderFound: true, saveFolderDrive: 'virtual' },
  })
  // The folder is there from the last time.
  expect(await saveInDrive(options)).toMatchObject({ saveFolder: folder })
  expect(readdirSync(mine)).toEqual(['Grabmux'])
  expect(await resetSaveFolder(options as never)).toMatchObject({ saveFolderDrive: null })
  expect(await withFolderState(settings)).toMatchObject({ saveFolderDrive: null })
})

it('does not save in Drive if a folder cannot be made there', async () => {
  const { options, settings, saveFolder } = device('pc')
  vi.spyOn(options.backup!.target!, 'findDrive').mockResolvedValue({
    ...{ folder: join(saveFolder, 'gone'), kind: 'virtual' },
  })
  await expect(saveInDrive(options)).rejects.toThrow('ENOENT')
  expect(settings.get().saveFolder).toBe(saveFolder)
})

it('restores into Drive, and works on the drive of the PC meanwhile', async () => {
  const { folder } = await backedUp((pc) => pc.save('Sky/Kites.mp4'))
  const pc = device('new')
  const mine = driveLetter()
  const { saveFolder } = await saveInDrive(pc.options)
  vi.spyOn(folders, 'freeBytesIn').mockImplementation((one) =>
    Promise.resolve(one === work ? 1 : 100 * GB),
  )
  expect(await pc.restore(folder)).toMatchObject({
    step: 'failed',
    problem: expect.stringMatching(/^Not enough space on drive [A-Z]:\. While the save/) as string,
  })
  expect(readdirSync(join(mine, 'Grabmux'))).toEqual([])

  vi.restoreAllMocks()
  // Left there when Grabmux was ended the last time.
  mkdirSync(join(work, '.grabmux-restored'))
  writeFileSync(join(work, '.grabmux-restored', '0'), 'half')
  const seen: string[][] = []
  const real = saving.moveWithoutOverwriting
  vi.spyOn(saving, 'moveWithoutOverwriting').mockImplementation((source, ...place) => {
    seen.push([source, ...readdirSync(join(saveFolder, 'Sky'))])
    return real(source, ...place)
  })
  expect(await pc.restore(folder)).toMatchObject({ step: 'done', copied: 1 })
  expect(seen).toEqual([[join(work, '.grabmux-restored', '0')]])
  expect(contentOf(saveFolder)).toEqual({ 'Sky/Kites.mp4': 'Sky/Kites.mp4' })
  expect(readdirSync(work)).toEqual([])
})

it('works on the PC too if Drive was started only after Grabmux', async () => {
  const { folder } = await backedUp((pc) => pc.save('Sky/Kites.mp4'))
  const pc = device('new')
  const virtual = driveLetter()
  const away = `${virtual}-away`
  renameSync(virtual, away)
  standIn({})
  pc.settings.set({ saveFolder: join(virtual, 'Grabmux') })
  expect(await withFolderState(pc.settings)).toMatchObject({ saveFolderDrive: null })
  renameSync(away, virtual)
  mkdirSync(join(virtual, 'Grabmux'))
  standIn({ virtual: join(virtual, '..') })
  vi.spyOn(folders, 'freeBytesIn').mockImplementation((one) =>
    Promise.resolve(one === work ? 1 : 100 * GB),
  )
  expect(await pc.restore(folder)).toMatchObject({
    step: 'failed',
    problem: expect.stringMatching(/^Not enough space on drive [A-Z]:/) as string,
  })
})
