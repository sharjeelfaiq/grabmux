import { createReadStream, createWriteStream } from 'node:fs'
import { readdir, rename, rm, stat, truncate } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createWorkFolder } from './fetch-streams'

const REMOVE = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }

export const isInside = (workFolder: string, saveFolder: string): boolean =>
  resolve(dirname(workFolder)) === resolve(saveFolder)

const TAIL_BYTES = 1024

/**
 * Drops the end of unfinished streams before yt-dlp goes on with them. The end may
 * be damaged, and yt-dlp fails if a stream turns out to be complete already.
 */
export async function trimUnfinished(workFolder: string): Promise<void> {
  const names = await readdir(workFolder)
  for (const name of names.filter((name) => name.endsWith('.part'))) {
    // Streams that arrive in pieces keep their own record of what is there.
    if (names.includes(name.replace(/\.part$/, '.ytdl'))) continue
    const file = join(workFolder, name)
    await truncate(file, Math.max(0, (await stat(file)).size - TAIL_BYTES))
  }
}

/**
 * Brings the unfinished files of an earlier attempt to another save folder. The
 * old folder is removed only after everything has arrived in the new one.
 */
export async function moveWorkFolder(
  earlier: string,
  saveFolder: string,
  signal: AbortSignal,
): Promise<string> {
  const sameDrive = join(saveFolder, basename(earlier))
  const isMoved = await rename(earlier, sameDrive).then(
    () => true,
    () => false,
  )
  if (isMoved) return sameDrive

  const folder = await createWorkFolder(saveFolder)
  try {
    for (const name of await readdir(earlier)) {
      const from = createReadStream(join(earlier, name))
      await pipeline(from, createWriteStream(join(folder, name)), { signal })
    }
  } catch (error) {
    await rm(folder, REMOVE).catch(() => undefined)
    throw error
  }
  await rm(earlier, REMOVE).catch(() => undefined)
  return folder
}
