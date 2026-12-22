import { randomUUID } from 'node:crypto'
import { readdir, rm, stat, statfs, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative } from 'node:path'
import { formatBytes } from '@shared/format-bytes'

export type FolderCheck =
  | { ok: true; warning?: string }
  | {
      ok: false
      problem: 'folder-missing' | 'folder-not-writable' | 'folder-of-app' | 'not-enough-space'
      message: string
    }

const freeBytesIn = async (folder: string) => {
  const { bavail, bsize } = await statfs(folder)
  return bavail * bsize
}

/** True for the folder itself and for everything inside it. */
function contains(outer: string, folder: string): boolean {
  const path = relative(outer.toLowerCase(), folder.toLowerCase())
  return !path.startsWith('..') && !isAbsolute(path)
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

/** True if the files in a folder could not be joined into one more file beside them. */
export const isTooFull = async (folder: string): Promise<boolean> =>
  (await freeBytesIn(folder)) < (await sizeOf(folder))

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

  if (neededBytes === null) {
    return {
      ok: true,
      warning: 'The size of this video is unknown, so it may not fit on the drive.',
    }
  }
  const free = await freeBytes(folder).catch(() => null)
  if (free === null) {
    return { ok: true, warning: `Grabmux could not check the free space for ${folder}.` }
  }
  if (free < neededBytes) {
    return {
      ok: false,
      problem: 'not-enough-space',
      message: `This download needs about ${formatBytes(neededBytes)} of free space, but only ${formatBytes(free)} is free. Choose another folder or a lower quality.`,
    }
  }
  return { ok: true }
}
