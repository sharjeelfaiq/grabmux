import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import type { BackupSource, BackupTarget } from '@shared/backend/options'
import { readBackup, writeBackup, type Backup } from '@shared/backend/settings/backup-file'
import { BackupWork } from '@shared/backend/settings/backup-work'
import type { BackupOptions } from '@shared/backend/settings/folder-backup'
import { openDatabase } from '../../../src/main/database/open-database'
import { folderSource, folderTarget } from '../../../src/main/settings/backup-folder'

// Devices with real folders and databases, for the tests of whole backups. What is no video begins with "<".

const root = mkdtempSync(join(tmpdir(), 'grabmux-whole-'))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }))

/** Moves on with each video, and is long ago, so that no two are saved at the same time. */
let clock = Date.UTC(2026, 9, 1)
let folders = 0

export const newFolder = (name = 'folder'): string => {
  const folder = join(root, `${name}-${folders++}`)
  mkdirSync(folder)
  return folder
}

export function put(folder: string, place: string, content: string | Buffer): string {
  const file = join(folder, ...place.split('/'))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
  return file
}

/** All files in a folder with "/" between the folders, and what is in them. */
export const contentOf = (folder: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((one) => one.isFile())
      .map((one) => join(one.parentPath, one.name))
      .map((file): [string, string] => [
        file.slice(folder.length + 1).replaceAll('\\', '/'),
        readFileSync(file, 'utf8'),
      ])
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  )

export const LIST = 'Grabmux backup.json'
/** The same without the lists. */
export const filesOf = (folder: string) =>
  Object.fromEntries(Object.entries(contentOf(folder)).filter(([place]) => !/\.json$/.test(place)))
export const listIn = async (folder: string, name = LIST) =>
  (await readBackup(readFileSync(join(folder, name), 'utf8'))) as Backup

interface Video {
  id?: string
  title?: string
  seconds?: number
  at?: number
  quality?: Parameters<HistoryStore['add']>[1]
}

export function device(name: string) {
  const saveFolder = newFolder(name)
  const database = openDatabase(':memory:')
  const settings = new SettingsStore(database, saveFolder)
  const history = new HistoryStore(database)
  /** What the user chooses next. */
  const chosen: { folder: string | null } = { folder: null }
  const target: BackupTarget = folderTarget(() => Promise.resolve(chosen.folder))
  const awake: boolean[] = []
  const options: BackupOptions = {
    ...{ settings, history, ownFolders: [] },
    programs: () => Promise.resolve({ ffprobe: { path: 'ffprobe' } } as Programs),
    backup: {
      pickSource: (): Promise<BackupSource | null> =>
        chosen.folder === null ? Promise.resolve(null) : folderSource(chosen.folder),
      keepAwake: (isBusy) => awake.push(isBusy),
      target,
    },
  }
  const work = new BackupWork(options)
  const ended = async () => {
    while (/looking|copying/.test(work.state().step)) await new Promise((done) => setTimeout(done))
    return work.state()
  }
  return {
    ...{
      saveFolder,
      database: { close: () => void database.close() },
      settings,
      history,
      chosen,
      target,
      options,
      work,
      awake,
      ended,
    },
    /** A video with one file, or with several if it was split. */
    save: (places: string | Record<string, string>, about: Video = {}) => {
      const files = Object.entries(typeof places === 'string' ? { [places]: places } : places)
      const pieces = files.map(([place, content]) => ({
        title: place,
        file: put(saveFolder, place, content),
      }))
      const title = about.title ?? files[0]![0].replace(/^.*\/|\.\w+$/g, '')
      const video = {
        id: about.id ?? `${title.toLowerCase().replace(/\W/g, '_')}_00001`,
        ...{ title, durationSeconds: about.seconds ?? 60 },
      }
      const at = new Date(about.at ?? clock++)
      const several = pieces.length > 1 ? pieces : undefined
      return history.add(video, about.quality ?? { kind: 'best' }, pieces[0]!.file, several, at)
    },
    choose: async (folder: string) => {
      chosen.folder = folder
      return work.chooseFolder()
    },
    backUp: () => (work.start(), ended()),
    open: (folder: string, more = false) => {
      chosen.folder = folder
      return work.openRestore({ more })
    },
    restore: async (folder: string) => {
      chosen.folder = folder
      const reply = await work.openRestore({ more: false })
      if (reply.status !== 'ok') throw new Error(JSON.stringify(reply))
      work.startRestore()
      return ended()
    },
    byTitle: (title: string): ReturnType<HistoryStore['list']> =>
      history.list().filter((one) => one.title === title),
  }
}
export type Device = ReturnType<typeof device>

/** A device with some videos and their backup. */
export async function backedUp(save: (pc: Device) => void) {
  const pc = device('old')
  save(pc)
  const folder = join(newFolder('drive'), 'Grabmux backup')
  await pc.choose(folder)
  const state = await pc.backUp()
  if (state.step !== 'done') throw new Error(JSON.stringify(state))
  return { pc, folder }
}

/** Changes the list of a backup, as anybody can. */
export async function changeList(folder: string, change: (list: Backup) => void): Promise<void> {
  const list = await listIn(folder)
  change(list)
  const settings = new SettingsStore(openDatabase(':memory:'), folder).get()
  writeFileSync(join(folder, LIST), await writeBackup({ ...list, settings }))
}
