import { lstat, readdir, readFile, rename } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join } from 'node:path'
import type { DeleteAnswer, RenameAnswer } from '@shared/backend/options'
import { moveWithoutOverwriting, savedName } from '../platform/saving'

/** Between the end of a download and its place in the history. */
const SPARE_MS = 60_000

/**
 * What is there in place of a file that Grabmux saved at this time. A folder is another thing, and so is
 * a file that is newer, because it only has the same name.
 */
async function whatIsThere(file: string, savedAt: number): Promise<'missing' | 'another' | 'ours'> {
  const found = isAbsolute(file) && (await lstat(file).catch(() => null))
  if (!found) return 'missing'
  return found.isFile() && found.birthtimeMs <= savedAt + SPARE_MS ? 'ours' : 'another'
}

/** Moves such a file to the Recycle Bin. Everything else stays. */
export async function deleteFile(
  file: string,
  savedAt: number,
  moveToBin: (file: string) => Promise<void>,
): Promise<DeleteAnswer> {
  const found = await whatIsThere(file, savedAt)
  if (found !== 'ours') return found
  return moveToBin(file).then(
    () => 'deleted',
    () => 'refused',
  )
}

/** Gives such a file another name in its folder. It gets a number if another file is called so. */
export async function renameFile(
  file: string,
  savedAt: number,
  name: string,
): Promise<RenameAnswer> {
  const found = await whatIsThere(file, savedAt)
  if (found !== 'ours') return found
  if (name === savedName(file)) return { file }
  const ending = extname(file)
  try {
    if (name.toLowerCase() !== savedName(file).toLowerCase()) {
      return { file: await moveWithoutOverwriting(file, dirname(file), name, ending) }
    }
    // For Windows it is the same name, so the file itself would be in the way.
    const target = join(dirname(file), `${name}${ending}`)
    await rename(file, target)
    return { file: target }
  } catch {
    return 'refused'
  }
}

/** The other files in its folder whose names begin with the name of this one. */
export async function filesBeside(file: string): Promise<{ file: string; name: string }[]> {
  const folder = dirname(file)
  const names = await readdir(folder).catch((): string[] => [])
  return names
    .filter((name) => name.startsWith(`${savedName(file)}.`) && name !== basename(file))
    .map((name) => ({ file: join(folder, name), name }))
}

/** Reads one of them as text, but only if Grabmux saved it at this time. */
export async function readBeside(file: string, savedAt: number, most: number): Promise<string> {
  if ((await whatIsThere(file, savedAt)) !== 'ours') throw new Error('This is another file')
  if ((await lstat(file)).size > most) throw new Error('The file is too large')
  return readFile(file, 'utf8')
}
