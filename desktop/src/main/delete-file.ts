import { lstat } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import type { DeleteAnswer } from '@shared/backend/options'

/** Between the end of a download and its place in the history. */
const SPARE_MS = 60_000

/**
 * Moves a file that Grabmux saved at this time to the Recycle Bin. A folder stays, and so does a
 * file that is newer, because it is another one with the same name.
 */
export async function deleteFile(
  file: string,
  savedAt: number,
  moveToBin: (file: string) => Promise<void>,
): Promise<DeleteAnswer> {
  const found = isAbsolute(file) && (await lstat(file).catch(() => null))
  if (!found) return 'missing'
  if (!found.isFile() || found.birthtimeMs > savedAt + SPARE_MS) return 'another'
  return moveToBin(file).then(
    () => 'deleted',
    () => 'refused',
  )
}
