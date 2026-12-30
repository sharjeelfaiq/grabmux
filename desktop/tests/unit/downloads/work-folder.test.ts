import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { savePlan } from '@shared/backend/video/stream-plan'
import { checkEarlierFiles, trimUnfinished } from '@shared/backend/downloads/work-folder'

let folder: string
beforeEach(() => (folder = mkdtempSync(join(tmpdir(), 'grabmux-work-'))))
afterEach(() => rmSync(folder, { recursive: true, force: true }))

it('trims unfinished streams only', async () => {
  const content = 'x'.repeat(3000)
  const files = ['video.f1.webm', 'video.f2.webm.part', 'video.f3.mp4.part', 'video.f3.mp4.ytdl']
  for (const name of files) writeFileSync(join(folder, name), content)
  writeFileSync(join(folder, 'video.f4.webm.part'), 'short')
  mkdirSync(join(folder, 'other'))
  await trimUnfinished(folder)
  const sizes = readdirSync(folder)
    .filter((name) => name !== 'other')
    .map((name) => [name, readFileSync(join(folder, name)).length])
  expect(Object.fromEntries(sizes)).toEqual({
    'video.f1.webm': 3000,
    'video.f2.webm.part': 3000 - 1024,
    'video.f3.mp4.part': 3000,
    'video.f3.mp4.ytdl': 3000,
    'video.f4.webm.part': 0,
  })
})

it('drops what yt-dlp added without writing it down', async () => {
  const [part, record] = [join(folder, 'video.mp4.part'), join(folder, 'video.mp4.ytdl')]
  const after = async (bytes: object, size: number) => {
    writeFileSync(
      record,
      JSON.stringify({ downloader: { current_fragment: { index: 2 }, ...bytes } }),
    )
    writeFileSync(part, Buffer.alloc(size, 1))
    return [await trimUnfinished(folder), readFileSync(part).length]
  }
  expect(await after({ bytes: 2000 }, 3000)).toEqual([true, 2000])
  expect(await after({ bytes: 2000 }, 2000)).toEqual([true, 2000])
  expect(await after({ bytes: 0 }, 400)).toEqual([true, 0])
  // Not everything reached the drive.
  expect(await after({ bytes: 2000 }, 1999)).toEqual([false, 1999])
  // From an earlier version of Grabmux.
  expect(await after({}, 3000)).toEqual([true, 3000])
})

describe('checkEarlierFiles', () => {
  const info = (video: object = {}) =>
    JSON.stringify({
      formats: [
        { format_id: '1', filesize: 5000, url: 'https://example.com/a?lmt=17&x=1', ...video },
        { format_id: '2', url: 'https://example.com/lmt/18/b' },
        { format_id: '3', filesize: 1 },
      ],
    })
  const write = (name: string, content: string | Buffer) =>
    writeFileSync(join(folder, name), content)
  const sizes = () =>
    Object.fromEntries(
      readdirSync(folder)
        .filter((name) => name.startsWith('video.'))
        .map((name) => [name, readFileSync(join(folder, name)).length]),
    )
  const check = (infoJson = info()) =>
    checkEarlierFiles(folder, infoJson, new AbortController().signal)
  const data = (length: number) => Buffer.alloc(length, 1)

  it('goes on with the same streams, even if others have changed', async () => {
    await savePlan(folder, info(), ['1', '2'])
    write('video.f1.mp4', data(5000))
    write('video.f2.webm.part', data(3000))
    const changedOther = info().replace('"filesize":1}', '"filesize":2}')
    expect(await check(changedOther)).toEqual({ state: 'usable', streams: '1+2' })
    expect(sizes()).toEqual({ 'video.f1.mp4': 5000, 'video.f2.webm.part': 3000 - 1024 })
  })

  it('has nothing to go on from before the first stream', async () => {
    write('info.json', '{}')
    expect(await check()).toEqual({ state: 'none' })
  })

  it.each([
    ['size', { filesize: 6000 }],
    ['version', { url: 'https://example.com/a?lmt=99' }],
    ['name', { format_id: '9' }],
  ])('notices that a stream has another %s', async (_, change) => {
    await savePlan(folder, info(), ['1', '2'])
    write('video.f1.mp4.part', data(3000))
    expect(await check(info(change))).toEqual({ state: 'changed' })
  })

  it('drops the zeros that a power cut leaves, also from a stream that looks complete', async () => {
    await savePlan(folder, info(), ['1', '2'])
    write('video.f1.mp4', Buffer.concat([data(3500), Buffer.alloc(1500)]))
    write('video.f2.webm.part', Buffer.concat([data(4000), Buffer.alloc(3_000_000)]))
    expect(await check()).toEqual({ state: 'usable', streams: '1+2' })
    expect(sizes()).toEqual({
      'video.f1.mp4.part': 3500 - 1024,
      'video.f2.webm.part': 4000 - 1024,
    })
  })

  it('goes on with a stream that is shorter than it should be', async () => {
    await savePlan(folder, info(), ['1', '2'])
    write('video.f1.mp4', data(4000))
    expect(await check()).toEqual({ state: 'usable', streams: '1+2' })
    expect(sizes()).toEqual({ 'video.f1.mp4.part': 4000 - 1024 })
  })

  it.each([
    ['only zeros', Buffer.alloc(3000)],
    ['more than the whole stream', data(5001)],
  ])('finds a damaged file with %s', async (_, content) => {
    await savePlan(folder, info(), ['1', '2'])
    write('video.f1.mp4.part', content)
    expect(await check()).toEqual({ state: 'damaged' })
  })

  it.each(['', '[]', '[{"id":"1","byt', '[{"id":"b/w","bytes":1,"version":null}]'])(
    'cannot use files without a good record: %j',
    async (record) => {
      write('streams.json', record)
      write('video.f1.mp4.part', data(3000))
      expect(await check()).toEqual({ state: 'damaged' })
    },
  )
})
