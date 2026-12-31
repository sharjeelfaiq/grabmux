import {
  lstat,
  mkdir,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  utimes,
  writeFile,
} from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { APP_NAME } from '@shared/app-info'
import { folderExists } from '@shared/backend/files/folders'
import type { BackupSource, BackupTarget } from '@shared/backend/options'
import { MOST_FILES } from '@shared/backend/settings/folder-backup'
import type { FoundFile } from '@shared/backend/settings/pair-files'
import { copyIn, PART, partName, patiently } from '../platform/copy-in'
import { contains, findDrive } from '../platform/drive'
import { copyLargeFile } from '../platform/files'

/** What a backup is called inside the folder that the user chooses. */
const BACKUP = `${APP_NAME} backup`
const BACKUP_LIST = new RegExp(`^${BACKUP}\\b.*\\.json$`, 'i')
/** Nothing in a list has more folders and a name, so what is deeper is not a part of a backup. */
const MOST_PARTS = 6

const DAY_MS = 24 * 60 * 60 * 1000
const REMOVE = { force: true, maxRetries: 5, retryDelay: 100 }

const pathOf = (folder: string, place: string) => join(folder, ...place.split('/'))
const isLeft = async (path: string) => Date.now() - (await lstat(path)).mtimeMs > DAY_MS

/**
 * Lists everything in a folder, but follows no links, because they can lead anywhere. It stops after so many files.
 * "tidies" deletes unfinished files that a backup left behind. Newer ones can belong to another PC.
 */
async function filesIn(
  root: string,
  most: number,
  tidies: boolean,
  signal?: AbortSignal,
): Promise<FoundFile[]> {
  const found: FoundFile[] = []
  const folders: string[][] = [[]]
  for (const parts of folders) {
    signal?.throwIfAborted()
    const folder = join(root, ...parts)
    const names = await readdir(folder).catch((error: NodeJS.ErrnoException) => {
      // Windows keeps some folders to itself, for example at the top of a drive.
      if (parts.length > 0 && /^(EPERM|EACCES)$/.test(error.code ?? '')) return []
      throw error
    })
    const looks = await Promise.all(
      names.map((name) => lstat(join(folder, name)).catch(() => null)),
    )
    for (const [index, name] of names.entries()) {
      const look = looks[index]
      const place = [...parts, name]
      if (look?.isDirectory() && place.length < MOST_PARTS) folders.push(place)
      if (!look?.isFile()) continue
      if (!PART.test(name)) found.push({ place: place.join('/'), bytes: look.size })
      else if (tidies && (await isLeft(join(folder, name)).catch(() => false))) {
        await rm(join(folder, name), REMOVE).catch(() => undefined)
      }
    }
    if (found.length > most) break
  }
  return found
}

async function readText(path: string, most: number): Promise<string> {
  if ((await stat(path)).size > most) throw new Error('This file is too large')
  return readFile(path, 'utf8')
}

/** Makes the folders of a place, but not the backup folder itself. If that is gone, nothing may go on. */
async function makeFolders(folder: string, places: readonly string[]): Promise<string> {
  let made = folder
  for (const name of places) {
    made = join(made, name)
    await mkdir(made).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'EEXIST') throw error
    })
  }
  return made
}

async function add(
  from: string,
  folder: string,
  place: string,
  signal: AbortSignal,
  moved: (bytes: number) => void,
): Promise<string> {
  const parts = place.split('/')
  const name = parts.pop()!
  const ending = extname(name)
  const inside = await makeFolders(folder, parts)
  const file = await copyIn(from, inside, basename(name, ending), ending, signal, moved)
  return [...parts, basename(file)].join('/')
}

async function writeList(folder: string, name: string, text: string): Promise<void> {
  const part = join(folder, partName())
  try {
    await writeFile(part, text, { flag: 'wx', flush: true })
    // Google Drive reads the list from before for a moment.
    await patiently(() => rename(part, join(folder, name)))
  } catch (error) {
    await rm(part, REMOVE).catch(() => undefined)
    throw error
  }
}

/** Where a folder really is, also through a link or a letter that stands for it. It may not be there yet. */
const realFolder = (folder: string): Promise<string> =>
  realpath(folder).catch(async () =>
    dirname(folder) === folder ? folder : join(await realFolder(dirname(folder)), basename(folder)),
  )

const hasList = async (folder: string): Promise<boolean> =>
  (await readdir(folder)).some((name) => BACKUP_LIST.test(name))

/** The folder for the backup, in the one that the user chose or that one itself, if it is one already. */
export async function backupFolderIn(chosen: string): Promise<string> {
  const isOne = basename(chosen).toLowerCase() === BACKUP.toLowerCase()
  return isOne || (await hasList(chosen).catch(() => false)) ? chosen : join(chosen, BACKUP)
}

export const folderTarget = (pick: BackupTarget['pick']): BackupTarget => ({
  pick: async (current) => {
    const chosen = await pick(current)
    return chosen === null ? null : backupFolderIn(chosen)
  },
  findDrive: () => findDrive(),
  // Always in a folder of its own there, also if a phone has put its lists beside other files of the user.
  folderInDrive: async () => {
    const drive = await findDrive()
    return drive && join(drive.folder, BACKUP)
  },
  prepare: async (folder) => {
    if (await folderExists(folder)) return true
    if (!(await folderExists(dirname(folder)))) return false
    await mkdir(folder)
    return true
  },
  isThere: folderExists,
  overlaps: async (folder, other) => {
    const [one, two] = [await realFolder(folder), await realFolder(other)]
    return contains(one, two) || contains(two, one)
  },
  files: (folder, most, signal) => filesIn(folder, most, true, signal),
  readText: (folder, place, most) => readText(pathOf(folder, place), most),
  add,
  writeList,
})

/** A backup in the folder that the user chose, or in the one of that name below it. It is only read. */
export async function folderSource(chosen: string): Promise<BackupSource> {
  const usual = await backupFolderIn(chosen)
  const folder = (await folderExists(usual)) ? usual : chosen
  const files = await filesIn(folder, MOST_FILES, false)
  const pathAt = (index: number) => pathOf(folder, files[index]!.place)
  return {
    files,
    readText: (index, most) => readText(pathAt(index), most),
    copy: async (index, to, signal) => {
      const { atime, mtime } = await stat(pathAt(index))
      await copyLargeFile(pathAt(index), to, signal)
      await utimes(to, atime, mtime)
    },
    isThere: () => folderExists(folder),
  }
}
