import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BackendOptions, DeleteAnswer } from '@shared/backend/options'
import { HistoryStore } from '@shared/backend/database/history'
import { SavedVideos } from '@shared/backend/saved/saved-videos'
import { openDatabase } from '../../../src/main/database/open-database'
import { deleteFile } from '../../../src/main/saved/saved-file'

let folder: string
let history: HistoryStore
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-delete-'))
  history = new HistoryStore(openDatabase(':memory:'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }))

const make = (name: string, bytes = 3) => {
  writeFileSync(join(folder, name), 'x'.repeat(bytes))
  return join(folder, name)
}
/** Instead of the Recycle Bin of this PC. */
const bin = vi.fn((file: string) => Promise.resolve(rmSync(file)))
const HOUR = 3_600_000

it('moves only the file that was saved to the Recycle Bin', async () => {
  const file = make('Kites.mp4')
  // A file with the same name that is newer than the download.
  expect(await deleteFile(file, Date.now() - HOUR, bin)).toBe('another')
  mkdirSync(join(folder, 'inside'))
  expect(await deleteFile(join(folder, 'inside'), Date.now(), bin)).toBe('another')
  expect(await deleteFile(join(folder, 'gone.mp4'), Date.now(), bin)).toBe('missing')
  expect(await deleteFile('Kites.mp4', Date.now(), bin)).toBe('missing')
  expect(bin).not.toHaveBeenCalled()

  const locked = () => Promise.reject(new Error('It is open'))
  expect(await deleteFile(file, Date.now(), locked)).toBe('refused')
  expect(await deleteFile(file, Date.now(), bin)).toBe('deleted')
  expect(existsSync(file)).toBe(false)
})

const savedWith = (answer: (file: string) => DeleteAnswer) => {
  const deleteFile = vi.fn<BackendOptions['deleteFile']>((file) => Promise.resolve(answer(file)))
  type Options = ConstructorParameters<typeof SavedVideos>
  const options = { history, deleteFile } as unknown as Options[0]
  const failed = { restore: () => [], forgetRemoved: () => undefined } as unknown as Options[1]
  const tidy = vi.fn()
  const closing = new AbortController()
  return {
    saved: new SavedVideos(options, failed, { tidy }, closing.signal),
    deleteFile,
    tidy,
    closing,
  }
}
const add = (id: string, file: string, files?: { title: string; file: string }[]) =>
  history.add({ id, title: id, durationSeconds: 1 }, { kind: 'best' }, file, files)

it('takes a deleted video out of the list, and still knows that it was saved', async () => {
  add('kites_00001', 'C:\\a.mp4')
  const { saved, deleteFile } = savedWith(() => 'deleted')
  const [item] = await saved.list()
  expect(await saved.deleteFiles([item!.id])).toEqual([])
  expect(deleteFile).toHaveBeenCalledExactlyOnceWith('C:\\a.mp4', item!.finishedAt)
  expect(history.list()).toEqual([])
  expect(history.remembered()).toMatchObject([{ videoId: 'kites_00001' }])
  // Nothing of the user can be reached with a number that is not in the list.
  const problem = 'The file was moved, renamed or deleted.'
  expect(await saved.deleteFiles([99])).toEqual([{ id: 99, problem }])
  expect(deleteFile).toHaveBeenCalledOnce()
})

it.each([
  ['missing', /^The file was moved/],
  ['another', /^Another file has this name now/],
  ['refused', /^Windows did not allow it.*open in another program/],
] as const)('explains a file that is %s, and keeps it in the list', async (answer, message) => {
  add('kites_00001', 'C:\\a.mp4')
  const { saved } = savedWith(() => answer)
  const { id } = history.list()[0]!
  expect(await saved.deleteFiles([id])).toEqual([
    { id, problem: expect.stringMatching(message) as string },
  ])
  expect(history.list()).toHaveLength(1)
})

it('deletes every file of a video that was split, also when one is gone already', async () => {
  const files = ['1', '2', '3'].map((title) => ({ title, file: `C:\\${title}.mp4` }))
  add('kites_00001', files[0]!.file, files)
  const { saved, deleteFile } = savedWith((file) => (file.includes('2') ? 'missing' : 'deleted'))
  expect(await saved.deleteFiles([history.list()[0]!.id])).toEqual([])
  expect(deleteFile.mock.calls.map(([file]) => file)).toEqual(files.map(({ file }) => file))
  expect(history.list()).toEqual([])
})

it('lets go of the text of a video when it cannot be brought back any more', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  add('kites_00001', 'C:\\a.mp4')
  add('kites_00002', 'C:\\b.mp4')
  const { saved, tidy } = savedWith(() => 'deleted')
  const [first, second] = history.list()
  await saved.remove([first!.id])
  // Also not because another file is deleted, or because the start is a while ago.
  await saved.deleteFiles([second!.id])
  vi.advanceTimersByTime(20_000)
  expect(tidy).not.toHaveBeenCalled()
  saved.forgetRemoved()
  expect(tidy).toHaveBeenCalledOnce()

  // Grabmux was closed before that. The next start does it, unless it is closed again at once.
  const next = savedWith(() => 'deleted')
  vi.advanceTimersByTime(20_000)
  expect(next.tidy).toHaveBeenCalledOnce()
  const last = savedWith(() => 'deleted')
  last.closing.abort()
  vi.advanceTimersByTime(20_000)
  expect(last.tidy).not.toHaveBeenCalled()
  vi.useRealTimers()
})

it('removes 2,000 at once and brings them back, without a wait that anybody feels', async () => {
  for (let id = 0; id < 2000; id++) add(`many_${id}`, `C:\\${id}.mp4`)
  const { saved } = savedWith(() => 'deleted')
  const ids = history.list().map(({ id }) => id)
  const start = performance.now()
  expect(await saved.remove(ids)).toEqual([])
  expect(performance.now() - start).toBeLessThan(1000)
  expect(await saved.restore()).toHaveLength(2000)
})

it('knows the size of each file, and stays quick with 5,000 videos', async () => {
  const [first, second] = [make('a.mp4', 5), make('b.mp4', 7)]
  const files = [first, second, join(folder, 'gone.mp4')]
  add(
    'split_00001',
    first,
    files.map((file) => ({ title: 'Part', file })),
  )
  add('gone_000001', files[2]!)
  const { saved } = savedWith(() => 'deleted')
  expect(await saved.list()).toMatchObject([
    { bytes: null, files: undefined },
    { bytes: 12, files: [{ bytes: 5 }, { bytes: 7 }, { bytes: null }] },
  ])
  for (let i = 0; i < 5000; i++) add(`v${i}`, i % 2 ? first : files[2]!)
  const began = performance.now()
  expect((await saved.list()).filter(({ bytes }) => bytes === 5)).toHaveLength(2500)
  expect(performance.now() - began).toBeLessThan(3000)
})
