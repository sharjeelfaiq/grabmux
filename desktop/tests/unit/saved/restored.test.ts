import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { BackendOptions } from '@shared/backend/options'
import { HistoryStore } from '@shared/backend/database/history'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { renameSaved } from '@shared/backend/saved/rename-saved'
import { SavedVideos } from '@shared/backend/saved/saved-videos'
import { Outbox } from '@shared/backend/send/outbox'
import { SavedSubtitles } from '@shared/backend/text/saved-subtitles'
import { openDatabase } from '../../../src/main/database/open-database'
import * as files from '../../../src/main/saved/saved-file'

// A backup brings files that are newer than their entry. Without the time of the restore, Grabmux would take each of
// them for a file of somebody else.

const LONG_AGO = Date.UTC(2020, 0, 1)
const best = { kind: 'best' } as const

let folder: string
let file: string
let history: HistoryStore
let options: BackendOptions
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-restored-'))
  const database = openDatabase(':memory:')
  history = new HistoryStore(database)
  file = join(folder, 'Kites.mp4')
  writeFileSync(file, 'video')
  writeFileSync(join(folder, 'Kites.en.srt'), '1\n00:00:01,000 --> 00:00:02,000\nRed kites\n')
  options = {
    history,
    pictures: new PictureStore(database, () => Promise.resolve(null)),
    settings: new SettingsStore(database, folder),
    programs: () => Promise.reject(new Error('No programs here')),
    filesBeside: files.filesBeside,
    readBeside: files.readBeside,
    renameFile: files.renameFile,
    deleteFile: (file: string, savedAt: number) =>
      files.deleteFile(file, savedAt, (one) => Promise.resolve(rmSync(one))),
  } as unknown as BackendOptions
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const entry = (files?: { title: string; file: string }[]) => {
  const video = { videoId: 'kites_00001', title: 'Kites', quality: best, durationSeconds: 60 }
  return history.addFromCopy([{ ...video, finishedAt: LONG_AGO, file, files }], [])[0]!
}
const remove = (id: number) => {
  const failed = {} as ConstructorParameters<typeof SavedVideos>[1]
  const closed = AbortSignal.abort()
  return new SavedVideos(options, failed, { tidy: () => undefined }, closed).deleteFiles([id])
}
const subtitles = (id: number) =>
  new SavedSubtitles(options).lines({ id, index: 0, track: 'beside:en' })

it('changes, sends and deletes no file of an entry that only came with a list', async () => {
  const id = entry()
  expect(await renameSaved(options, { id, name: 'Dragons' })).toContain('from another device')
  expect(await new Outbox(options).load([id])).toContain('only files that it saved itself')
  expect(await subtitles(id)).toBeNull()
  expect(await remove(id)).toMatchObject([{ id }])
  expect(readdirSync(folder).sort()).toEqual(['Kites.en.srt', 'Kites.mp4'])
})

it('changes, sends and deletes the file that a backup brought back', async () => {
  const id = entry()
  history.restored(id, [file], true)
  expect(await subtitles(id)).toMatchObject([{ text: 'Red kites' }])
  const outbox = new Outbox(options)
  expect(await outbox.load([id])).toBeNull()
  expect(outbox.items).toHaveLength(1)
  expect(await renameSaved(options, { id, name: 'Dragons' })).toBeNull()
  expect(readdirSync(folder).sort()).toEqual(['Dragons.en.srt', 'Dragons.mp4'])
  expect(await remove(id)).toEqual([])
  expect(existsSync(join(folder, 'Dragons.mp4'))).toBe(false)
  expect(history.list()).toEqual([])
})

it('leaves a file of the user alone that a list of a stranger names beside the video', async () => {
  const diary = join(folder, 'Diary.txt')
  writeFileSync(diary, 'mine')
  // The text is the first one, so it stood for the whole entry.
  const id = entry([
    { title: 'Description', file: diary },
    { title: 'Kites', file: 'C:\\gone' },
  ])
  history.restored(id, [undefined, file], true)
  expect(history.list()[0]!.file).toBe(file)
  expect(await renameSaved(options, { id, name: 'Dragons' })).toBeNull()
  expect(await remove(id)).toEqual([])
  expect(history.list()).toEqual([])
  expect(readdirSync(folder).sort()).toEqual(['Diary.txt', 'Dragons.en.srt'])
})
