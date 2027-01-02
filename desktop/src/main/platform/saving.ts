import { randomUUID } from 'node:crypto'
import { mkdir, open, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, extname, join, parse, relative } from 'node:path'
import {
  FAT_LIMIT,
  folderExists,
  freeBytesIn,
  type FolderCheck,
} from '@shared/backend/files/folders'
import { APP_NAME } from '@shared/app-info'
import { checkSpace } from '@shared/backend/downloads/space'
import { openFile } from '@shared/backend/engines/file-formats'
import { formatBytes } from '@shared/common/format-bytes'
import { claimName, copyIn, place } from './copy-in'
import { contains, driveNow, driveOf, isSameDrive, workOnThisPc } from './drive'

export { driveOf }

/**
 * Partial files are in the save folder itself, so both are on one drive. Only Google Drive would copy each of
 * them to the account, so there they are in Grabmux's own folder.
 */
export const workBase = (saveFolder: string): string =>
  driveNow(saveFolder) === null ? saveFolder : workOnThisPc()
export const tempBase = tmpdir

export async function saveFolderExists(folder: string): Promise<boolean> {
  if (!(await folderExists(folder))) return false
  await driveOf(folder)
  return true
}

/** Checks that a download can be saved, before any of it is downloaded. */
export async function checkSaveFolder(
  folder: string,
  neededBytes: number | null,
  /** Folders that are deleted when Grabmux is updated or uninstalled. */
  ownFolders: readonly string[] = [],
  freeBytes: (folder: string) => Promise<number> = freeBytesIn,
): Promise<FolderCheck> {
  if (!(await folderExists(folder))) {
    return {
      ok: false,
      problem: 'folder-missing',
      message: `The folder ${folder} was not found. Choose another folder.`,
    }
  }

  if (ownFolders.some((own) => contains(own, folder))) {
    return {
      ok: false,
      problem: 'folder-of-app',
      message: `${folder} belongs to Grabmux itself, and videos there would be deleted with it. Choose another folder.`,
    }
  }

  if ((await driveOf(folder)) !== null) return checkDrive(folder, neededBytes, freeBytes)

  const testFile = join(folder, `.grabmux-${randomUUID()}`)
  try {
    await writeFile(testFile, '', { flag: 'wx' })
    await rm(testFile, { force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    return {
      ok: false,
      problem: 'folder-not-writable',
      message: `Windows does not let Grabmux save files in ${folder}. Choose another folder.`,
    }
  }

  return checkSpace(neededBytes, () => freeBytes(folder), folder)
}

/** Drive could copy a test file, so there is none. All of the work is done on the drive of this PC. */
async function checkDrive(
  folder: string,
  neededBytes: number | null,
  freeBytes: (folder: string) => Promise<number>,
): Promise<FolderCheck> {
  const work = workOnThisPc()
  const letter = `drive ${parse(work).root.replace('\\', '')}`
  let free = 0
  const check = await checkSpace(neededBytes, async () => (free = await freeBytes(work)), letter)
  if (!check.ok) {
    const message = `Not enough space on ${letter}. While the save folder is in Google Drive, ${APP_NAME} works there first. This needs about ${formatBytes(neededBytes!)}, and ${formatBytes(free)} is free. Free some space or choose a lower quality.`
    return { ...check, message }
  }
  if (neededBytes === null || isSameDrive(work, folder)) return check
  // Only the finished file goes there.
  const there = await checkSpace(neededBytes / 2, () => freeBytes(folder), folder)
  return there.ok ? check : there
}

export const freeBytesFor = (folder: string): Promise<number | null> =>
  freeBytesIn(folder).catch(() => null)

/**
 * Windows does not tell programs like this one how a drive is formatted. So a file gets the size
 * without any content, which takes no time. Only a drive with FAT32 refuses just the larger one.
 */
export async function takesLargeFiles(folder: string): Promise<boolean> {
  const drive = await driveOf(folder)
  // Drive on a letter of its own looks like FAT32. In a folder of the PC, the format is the one of its drive.
  if (drive !== null) return drive === 'folder'
  const testFile = join(folder, `.grabmux-${randomUUID()}`)
  const file = await open(testFile, 'wx')
  const accepts = (bytes: number) =>
    file.truncate(bytes).then(
      () => true,
      () => false,
    )
  try {
    return (await accepts(FAT_LIMIT + 1)) || !(await accepts(FAT_LIMIT))
  } finally {
    // Otherwise Windows would fill it with zeros now.
    await accepts(0)
    await file.close()
    await rm(testFile, { force: true, maxRetries: 5, retryDelay: 100 })
  }
}

/** A folder of this name in the save folder, which is made if it is not there. */
export async function folderInside(saveFolder: string, name: string): Promise<string> {
  const folder = join(saveFolder, name)
  await mkdir(folder).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EEXIST') throw error
  })
  return folder
}

/** Moves a file into a folder under a free name and never replaces a file. */
export async function moveWithoutOverwriting(
  source: string,
  folder: string,
  name: string,
  extension: string,
): Promise<string> {
  const drive = await driveOf(folder)
  if (drive === null) return claimName(source, folder, name, extension)
  if (isSameDrive(source, folder)) {
    try {
      return await place(source, folder, name, extension)
    } catch (error) {
      // A folder can lead to another drive.
      if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error
    }
  }
  if (drive === 'virtual' && (await stat(source)).size > FAT_LIMIT) {
    throw new Error('EFBIG: File too large')
  }
  const file = await copyIn(source, folder, name, extension)
  await rm(source, { force: true }).catch(() => undefined)
  return file
}

export const openSaved = (file: string): { args: string[]; input?: string } => ({
  args: openFile(file),
})

export const deleteSaved = (file: string): Promise<void> => rm(file, { force: true })

export const setFileDate = (file: string, date: Date): Promise<void> => utimes(file, date, date)

export const savedName = (file: string): string => basename(file, extname(file))

export const savedBytes = (file: string): Promise<number | null> =>
  stat(file).then(
    (found) => (found.isFile() ? found.size : null),
    () => null,
  )

export const savedSizes = (files: readonly string[]): Promise<(number | null)[]> =>
  Promise.all(files.map(savedBytes))

export const placeOf = (file: string, saveFolder: string): string =>
  contains(saveFolder, file) ? relative(saveFolder, file).replaceAll('\\', '/') : basename(file)

export const addressesOf = (places: string[], saveFolder: string): Promise<string[]> =>
  Promise.resolve(places.map((place) => join(saveFolder, ...place.split('/'))))
