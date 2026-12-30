import { randomUUID } from 'node:crypto'
import { mkdir, open, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, extname, isAbsolute, join, relative } from 'node:path'
import {
  FAT_LIMIT,
  folderExists,
  freeBytesIn,
  type FolderCheck,
} from '@shared/backend/files/folders'
import { checkSpace } from '@shared/backend/downloads/space'
import { openFile } from '@shared/backend/engines/file-formats'

/** Partial files are in the save folder itself, so both are on one drive. */
export const workBase = (saveFolder: string): string => saveFolder
export const tempBase = tmpdir

export const saveFolderExists = folderExists

/** True for the folder itself and for everything inside it. */
function contains(outer: string, folder: string): boolean {
  const path = relative(outer.toLowerCase(), folder.toLowerCase())
  return !path.startsWith('..') && !isAbsolute(path)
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

/**
 * Windows does not tell programs like this one how a drive is formatted. So a file gets the size
 * without any content, which takes no time. Only a drive with FAT32 refuses just the larger one.
 */
export async function takesLargeFiles(folder: string): Promise<boolean> {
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
  for (let copy = 1; copy < 1000; copy++) {
    const target = join(folder, `${name}${copy === 1 ? '' : ` (${copy})`}${extension}`)
    try {
      // Creating the file first claims the name, even if two downloads finish together.
      await (await open(target, 'wx')).close()
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue
      throw error
    }
    try {
      await rename(source, target)
      return target
    } catch (error) {
      await rm(target, { force: true })
      throw error
    }
  }
  throw new Error(`Too many files are already named ${name}`)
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
