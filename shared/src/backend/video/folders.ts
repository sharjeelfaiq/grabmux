import { readdir, stat, statfs } from 'node:fs/promises'
import { join } from 'node:path'

export type FolderCheck =
  | { ok: true; warning?: string }
  | {
      ok: false
      problem: 'folder-missing' | 'folder-not-writable' | 'folder-of-app' | 'not-enough-space'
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

/** True if the files in a folder could not be joined into one more file beside them. */
export const isTooFull = async (folder: string): Promise<boolean> =>
  (await freeBytesIn(folder)) < (await sizeOf(folder))
