import { mkdirSync, mkdtempSync } from 'node:fs'
import { readdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { removeLeftCopies } from './copy-in'
import { prepareDrive } from './drive'

const REMOVE = { recursive: true, force: true, maxRetries: 10, retryDelay: 100 } as const
const DAY_MS = 24 * 60 * 60 * 1000
const usualParent = () => join(tmpdir(), 'grabmux-programs')

interface ProgramFolder {
  /** Makes the program put its temporary files there. */
  env: NodeJS.ProcessEnv
  remove: () => Promise<void>
}

/**
 * A folder for the temporary files of one program. yt-dlp.exe unpacks about 30 MB at each start and
 * deletes them only when it ends by itself, so without this every stopped download would leave them.
 */
export function makeProgramFolder(parent = usualParent()): ProgramFolder {
  try {
    mkdirSync(parent, { recursive: true })
    const folder = mkdtempSync(join(parent, 'run-'))
    return {
      env: { ...process.env, TEMP: folder, TMP: folder },
      // What cannot be deleted now goes at a later start.
      remove: () => rm(folder, REMOVE).catch(() => undefined),
    }
  } catch {
    // Not every program needs one, and those that do say themselves what is wrong.
    return { env: process.env, remove: () => Promise.resolve() }
  }
}

/** Deletes what was left behind when Grabmux itself was ended. Newer ones may still be in use. */
export async function removeOldProgramFolders(parent = usualParent()): Promise<void> {
  for (const name of await readdir(parent).catch(() => [])) {
    const folder = join(parent, name)
    const info = await stat(folder).catch(() => undefined)
    if (info && Date.now() - info.mtimeMs > DAY_MS) await rm(folder, REMOVE).catch(() => undefined)
  }
}

/** Before the first download: the folder for work that must not be done in Google Drive, and what the last time left. */
export function prepareFolders(data: string, isInstalled: boolean): void {
  const work = join(data, 'work')
  mkdirSync(work, { recursive: true })
  prepareDrive(work, isInstalled)
  void removeLeftCopies()
  void removeOldProgramFolders()
}
