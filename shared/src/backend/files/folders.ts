import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readdir, stat, statfs } from 'node:fs/promises'
import { join } from 'node:path'
import { tempBase, workBase } from '@platform/saving'

export type FolderCheck =
  | { ok: true; warning?: string }
  | {
      ok: false
      problem:
        | 'folder-missing'
        | 'folder-not-writable'
        | 'folder-of-app'
        | 'not-enough-space'
        | 'file-too-large'
      message: string
    }

export const freeBytesIn = async (folder: string): Promise<number> => {
  const { bavail, bsize } = await statfs(folder)
  return bavail * bsize
}

export const folderExists = (folder: string): Promise<boolean> =>
  stat(folder).then(
    (found) => found.isDirectory(),
    () => false,
  )

/** Bytes in the files directly inside a folder. */
export async function sizeOf(folder: string): Promise<number> {
  const names = await readdir(folder)
  const sizes = await Promise.all(names.map(async (name) => (await stat(join(folder, name))).size))
  return sizes.reduce((sum, size) => sum + size, 0)
}

/** Drives, sticks and cards with the old format FAT32 take no larger file. */
export const FAT_LIMIT = 4 * 1024 ** 3 - 1
const NEARLY = 64 * 1024 ** 2

/** True if a file has grown until its drive took no more of it, although there is room. */
export async function isAtFatLimit(folder: string): Promise<boolean> {
  const sizes = await Promise.all(
    (await readdir(folder)).map(async (name) => (await stat(join(folder, name))).size),
  )
  return Math.max(0, ...sizes) > FAT_LIMIT - NEARLY && (await freeBytesIn(folder)) > NEARLY
}

/** True if the files in a folder could not be joined into one more file beside them. */
export const isTooFull = async (folder: string): Promise<boolean> =>
  (await freeBytesIn(folder)) < (await sizeOf(folder))

/**
 * Creates the job's folder. On Windows it is in the save folder, so both are on one drive. Its name is noted before
 * it is there. If Grabmux ended between the two, nobody would ever delete the folder.
 */
export async function createWorkFolder(
  saveFolder: string,
  note?: (folder: string) => void,
): Promise<string> {
  const folder = join(workBase(saveFolder), `.grabmux-${randomUUID().slice(0, 8)}`)
  note?.(folder)
  await mkdir(folder)
  return folder
}

export const createTempFolder = (): Promise<string> => mkdtemp(join(tempBase(), 'grabmux-'))
